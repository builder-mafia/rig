// AppKit can reset the traffic lights after Wry has positioned them, notably
// when the window first becomes key or finishes a resize.
use block2::RcBlock;
use dispatch2::DispatchQueue;
use objc2::{
    rc::Retained,
    runtime::{AnyObject, NSObjectProtocol, ProtocolObject},
};
use objc2_app_kit::{
    NSViewFrameDidChangeNotification, NSWindow, NSWindowButton, NSWindowDidBecomeKeyNotification,
    NSWindowDidEndLiveResizeNotification, NSWindowDidExitFullScreenNotification, NSWindowStyleMask,
};
use objc2_foundation::{NSNotification, NSNotificationCenter, NSPoint};
use std::{
    ptr::NonNull,
    sync::atomic::{AtomicBool, Ordering},
};
use tauri::Manager;

#[derive(Default)]
pub struct Layout {
    compact: AtomicBool,
    queued: AtomicBool,
}

pub fn set_compact(app: &tauri::AppHandle, compact: bool) {
    let layout = app.state::<Layout>();
    if layout.compact.swap(compact, Ordering::Relaxed) != compact {
        schedule(app);
    }
}

pub struct Observers(Vec<Retained<ProtocolObject<dyn NSObjectProtocol>>>);

impl Drop for Observers {
    fn drop(&mut self) {
        let center = NSNotificationCenter::defaultCenter();
        for token in &self.0 {
            // SAFETY: These tokens were registered with this center below.
            unsafe { center.removeObserver(token.as_ref()) };
        }
    }
}

// A Tauri resize event can precede the final title bar layout. Observe the
// actual native views so a later AppKit reset is also corrected.
pub fn watch(app: &tauri::AppHandle) -> Option<Observers> {
    let main = app.get_webview_window("main")?;
    let ptr = main.ns_window().ok()?;
    // SAFETY: RunEvent::Ready runs on the main thread. Rig hides the main
    // window on close and keeps it alive until the app exits.
    let window = unsafe { &*ptr.cast::<NSWindow>() };
    let close = window.standardWindowButton(NSWindowButton::CloseButton)?;
    // SAFETY: Both parents are read on the same main-thread callback.
    let container = unsafe { close.superview()?.superview()? };
    close.setPostsFrameChangedNotifications(true);
    container.setPostsFrameChangedNotifications(true);
    schedule(app);
    let app = app.clone();
    let callback = RcBlock::new(move |_: NonNull<NSNotification>| schedule(&app));
    let center = NSNotificationCenter::defaultCenter();
    // SAFETY: Each notification is scoped to its AppKit sender. The block
    // captures only thread-safe handles and defers UI work to the main queue.
    let tokens = unsafe {
        [
            (NSViewFrameDidChangeNotification, &*close as &AnyObject),
            (NSViewFrameDidChangeNotification, &*container),
            (NSWindowDidBecomeKeyNotification, window),
            (NSWindowDidEndLiveResizeNotification, window),
            (NSWindowDidExitFullScreenNotification, window),
        ]
        .map(|(name, view)| {
            center.addObserverForName_object_queue_usingBlock(
                Some(name),
                Some(view),
                None,
                &callback,
            )
        })
    };
    Some(Observers(tokens.into()))
}

fn schedule(app: &tauri::AppHandle) {
    if app.state::<Layout>().queued.swap(true, Ordering::Relaxed) {
        return;
    }
    let app = app.clone();
    DispatchQueue::main().exec_async(move || {
        align(&app);
        // Ignore synchronous notifications from our own frame changes.
        app.state::<Layout>().queued.store(false, Ordering::Relaxed);
    });
}

// Figma coordinates are in points from the top left; AppKit's window
// coordinates start at the bottom left. Convert through the actual parent
// so the native buttons, hit targets and hover states stay together.
fn align(app: &tauri::AppHandle) -> Option<()> {
    let main = app.get_webview_window("main")?;
    let ptr = main.ns_window().ok()?;
    // SAFETY: Tauri owns this NSWindow. All AppKit work stays on the
    // main queue, with the window handle alive and no pointer retained.
    let window = unsafe { &*ptr.cast::<NSWindow>() };
    if !window.isVisible() || window.styleMask().contains(NSWindowStyleMask::FullScreen) {
        return None;
    }
    let buttons = [
        window.standardWindowButton(NSWindowButton::CloseButton)?,
        window.standardWindowButton(NSWindowButton::MiniaturizeButton)?,
        window.standardWindowButton(NSWindowButton::ZoomButton)?,
    ];
    // The document toolbar starts below the 9pt window inset and 1pt frame.
    let center_y = if app.state::<Layout>().compact.load(Ordering::Relaxed) {
        42.0
    } else {
        32.0
    };
    let y = window.frame().size.height - center_y;
    // SAFETY: The controls are retained and their view hierarchy is read
    // synchronously on the main thread. A missing title bar is a no-op.
    let parent = unsafe { buttons[0].superview()? };
    // Keep the buttons inside their native hit-test area if AppKit also
    // reverted the title bar to its compact height.
    let height = center_y + 16.0;
    if parent.bounds().size.height != height {
        // SAFETY: As above, the retained parent stays alive on this thread.
        let container = unsafe { parent.superview()? };
        let mut frame = container.frame();
        if frame.size.height != height {
            frame.origin.y += frame.size.height - height;
            frame.size.height = height;
            container.setFrame(frame);
            container.layoutSubtreeIfNeeded();
        }
    }
    for (button, x) in buttons.iter().zip([34.0, 57.0, 80.0]) {
        let center = parent.convertPoint_fromView(NSPoint::new(x, y), None);
        let frame = button.frame();
        let target = NSPoint::new(
            center.x - frame.size.width / 2.0,
            center.y - frame.size.height / 2.0,
        );
        if frame.origin != target {
            button.setFrameOrigin(target);
        }
    }
    Some(())
}
