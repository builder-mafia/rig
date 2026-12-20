import type { Locale } from '../i18n';

const changeKinds = ['new', 'improved', 'fixed'] as const;
type Localized<T> = Record<Locale, T>;
type Release = {
  version: string;
  date: string;
  title: Localized<string>;
  changes: ({ kind: (typeof changeKinds)[number] } & Localized<string>)[];
  diff?: Localized<[string, string]>;
};

// Newest first. Use the GitHub publication day in Korea, not the tag date.
const releases: Release[] = [
  {
    version: 'v26.1220.3',
    date: '2026-12-20',
    title: {
      ko: '스킬과 하위 파일을 더 쉽게 구분해요',
      en: 'A clearer file list in the sidebar',
    },
    changes: [
      {
        kind: 'improved',
        ko: '선택한 스킬 아래에 파일과 폴더를 어두운 배경으로 묶었어요. 폴더를 펼치면 들여쓰기와 세로선으로 어떤 파일이 어디에 속하는지 알 수 있어요.',
        en: 'Files and folders now sit in a recessed panel under the selected skill. Indentation and vertical lines show which files belong to each folder.',
      },
    ],
  },
  {
    version: 'v26.1220.2',
    date: '2026-12-20',
    title: {
      ko: '스킬 안의 파일을 한눈에',
      en: 'Work with the files in your skill',
    },
    changes: [
      {
        kind: 'new',
        ko: '스킬을 열면 함께 들어 있는 폴더와 파일도 볼 수 있어요. 코드는 바로 고치고, 이미지와 영상은 앱에서 확인해 보세요. 변경 기록은 SKILL.md에만 남아요.',
        en: 'Browse a skill’s folders, edit code, and preview images and videos. Only SKILL.md keeps version history.',
      },
      {
        kind: 'new',
        ko: '파일을 본문에 놓으면 열어 둔 파일과 같은 폴더에 추가돼요. 예를 들어 assets/cover.png를 보고 있다면 assets 폴더에 들어가요. 놓기 전에 왼쪽에서 초록색으로 표시된 폴더를 확인할 수 있어요.',
        en: 'Drop files into the main view to add them to the open file’s folder. If you’re viewing assets/cover.png, the sidebar highlights assets in green before you drop.',
      },
      {
        kind: 'new',
        ko: '더보기에서 스킬 이름을 바꾸면 폴더 이름과 SKILL.md의 name도 함께 바뀌어요. 필요 없는 파일은 하나씩 휴지통으로 옮길 수 있어요.',
        en: 'Rename a skill from More to update its folder and the name in SKILL.md together. Move individual files to the Trash.',
      },
      {
        kind: 'improved',
        ko: '버튼 아래 그림자를 줄이고 간격을 다듬었어요. 변경 기록은 오른쪽 위의 ×를 눌러 닫을 수 있어요.',
        en: 'Buttons have lighter shadows and more consistent spacing. Close History from the top right of the panel.',
      },
    ],
  },
  {
    version: 'v26.1220.1',
    date: '2026-12-20',
    title: {
      ko: '스킬 만들기와 관리',
      en: 'Create and manage skills',
    },
    changes: [
      {
        kind: 'new',
        ko: '스킬 목록 옆의 + 버튼으로 새 스킬을 만들 수 있어요. 쓰지 않는 스킬은 더보기 메뉴에서 휴지통으로 옮겨요.',
        en: 'Use the + button next to Skills to create a skill. Move unused skills to the Trash from the More menu.',
      },
      {
        kind: 'new',
        ko: '설정에서 앱 언어를 한국어나 영어로 바꿀 수 있어요. 편집 중에 ⌘B를 누르면 사이드바를 열고 닫을 수 있어요.',
        en: 'Switch between Korean and English in Settings. Press ⌘B while editing to show or hide the sidebar.',
      },
      {
        kind: 'improved',
        ko: '‘스킬 둘러보기’에서 디자인, 글쓰기 등 14개 분야별로 스킬을 찾을 수 있어요. 목록을 불러오지 못하면 바로 다시 시도할 수 있어요.',
        en: 'Browse 14 categories in Explore skills, including design and writing. If the list fails to load, you can retry in place.',
      },
      {
        kind: 'improved',
        ko: '사이드바를 닫아도 창 버튼과 파일 이름이 나란히 보이도록 정렬했어요.',
        en: 'Aligned the window controls and file name when the sidebar is closed.',
      },
      {
        kind: 'fixed',
        ko: '스크롤할 때 줄 번호와 강조 표시가 글보다 늦게 움직이던 문제를 고쳤어요. 글을 입력할 때 커서가 어긋나던 문제도 해결했어요.',
        en: 'Line numbers and highlights now scroll with the text, and the cursor lines up with what you type.',
      },
    ],
  },
  {
    version: 'v26.1218.1',
    date: '2026-12-19',
    title: {
      ko: '스킬 탐색과 변경 기록',
      en: 'Skill discovery and version history',
    },
    changes: [
      {
        kind: 'new',
        ko: '‘스킬 둘러보기’에서 skills.sh의 스킬을 검색하고, 지침과 파일을 확인한 뒤 Mac에 설치할 수 있어요.',
        en: 'Search skills.sh in Explore skills. Review the instructions and files before installing a skill on your Mac.',
      },
      {
        kind: 'new',
        ko: '변경 기록에서 이전 지침과 지금 지침을 나란히 보거나 한 줄씩 비교할 수 있어요. 원하는 버전으로 복원해도 복원 직전의 내용이 남아요.',
        en: 'Compare a saved version with your current instructions side by side or inline. Rig keeps a copy of your work before you restore an older version.',
      },
      {
        kind: 'improved',
        ko: '사이드바에는 ~/.agents/skills 안의 스킬만 모았어요. 스킬을 선택하면 바로 편집할 수 있고, 입력한 내용은 자동으로 저장돼요.',
        en: 'The sidebar now lists skills from ~/.agents/skills. Select one to start editing. Rig saves your changes automatically.',
      },
      {
        kind: 'fixed',
        ko: '‘다른 앱에서 열기’ 목록이 더보기 메뉴와 겹치던 문제를 고쳤어요.',
        en: 'The Open with submenu no longer overlaps the More menu.',
      },
    ],
    diff: {
      ko: [
        '회의 내용을 요약해 주세요.',
        '결정 사항과 담당자, 기한을 표로 정리해 주세요.',
      ],
      en: [
        'Summarize the meeting.',
        'Make a table of decisions, owners, and deadlines.',
      ],
    },
  },
  {
    version: 'v26.1108.1',
    date: '2026-11-08',
    title: {
      ko: '에이전트 설정을 한곳에서',
      en: 'Agent settings in one place',
    },
    changes: [
      {
        kind: 'new',
        ko: '설정 허브에서 Claude Code, Codex, Gemini CLI 등 여러 도구의 설정 파일을 열고 수정할 수 있게 됐어요.',
        en: 'The configuration hub brought together settings files for Claude Code, Codex, Gemini CLI and other tools.',
      },
      {
        kind: 'new',
        ko: '설정 항목을 찾아 값을 바꾸고 파일에 저장할 수 있게 됐어요.',
        en: 'You could find a setting, change its value and save it back to the file.',
      },
    ],
  },
  {
    version: 'v26.1106.1',
    date: '2026-11-06',
    title: {
      ko: '더 빠른 검색과 저장',
      en: 'Faster search and saving',
    },
    changes: [
      {
        kind: 'improved',
        ko: '스킬을 검색하거나 지침을 저장할 때 바뀐 부분만 화면에 다시 그리도록 개선했어요.',
        en: 'Rig now redraws only the parts of the list affected by a search or an edit.',
      },
      {
        kind: 'fixed',
        ko: '폴더 경로가 겹칠 때 서로 다른 목록이 섞여 보이던 문제를 고쳤어요.',
        en: 'Fixed a mix-up between different branches of the skill list when folder paths overlapped.',
      },
    ],
  },
  {
    version: 'v26.1102.1',
    date: '2026-11-02',
    title: {
      ko: '폴더 안의 스킬을 한 번에 삭제',
      en: 'Deleting skills in a folder',
    },
    changes: [
      {
        kind: 'new',
        ko: '폴더 메뉴에서 여러 스킬을 한 번에 삭제할 수 있게 됐어요. 숨긴 스킬과 하위 폴더의 스킬도 삭제 전에 경로를 확인할 수 있었어요.',
        en: 'The folder menu added bulk deletion with a review of each path, including hidden skills and skills in subfolders.',
      },
      {
        kind: 'improved',
        ko: '일부 스킬만 삭제된 경우 성공한 항목과 실패한 항목을 나눠서 표시했어요.',
        en: 'If a bulk deletion only partially succeeded, Rig showed which skills it deleted and which it kept.',
      },
    ],
  },
  {
    version: 'v26.1101.1',
    date: '2026-11-01',
    title: {
      ko: '바로 편집하고 공유하는 SKILL.md',
      en: 'Inline editing and sharing',
    },
    changes: [
      {
        kind: 'new',
        ko: '스킬을 고르면 SKILL.md 전체를 바로 수정하고 자동으로 저장할 수 있게 됐어요.',
        en: 'Selecting a skill opened the full SKILL.md file for editing with autosave.',
      },
      {
        kind: 'new',
        ko: '설치 요청 문구를 복사하거나 Finder와 다른 편집기에서 파일을 열 수 있게 됐어요.',
        en: 'Added an option to copy an installation prompt and open the file in Finder or another editor.',
      },
      {
        kind: 'improved',
        ko: '홈페이지와 가이드에 한국어와 영어 전환 기능을 추가했어요.',
        en: 'The website and guides added a switch between Korean and English.',
      },
    ],
  },
  {
    version: 'v26.1026.3',
    date: '2026-10-26',
    title: {
      ko: '스킬 복사와 붙여넣기',
      en: 'Copy and paste skills',
    },
    changes: [
      {
        kind: 'new',
        ko: '여러 스킬을 선택해 다른 폴더에 붙여넣거나 프로젝트 탭으로 끌어다 놓을 수 있게 됐어요.',
        en: 'You could copy several skills at once and paste them into a folder or drag them onto a project tab.',
      },
      {
        kind: 'improved',
        ko: '스크립트와 참고 자료까지 함께 복사하고, 이름이 겹치면 사본에 -copy를 붙여 기존 파일을 보존했어요.',
        en: 'Copies included scripts and reference files. When names matched, Rig added -copy to protect the existing files.',
      },
    ],
  },
  {
    version: 'v26.1026.2',
    date: '2026-10-26',
    title: {
      ko: '언어와 화면 모드 선택',
      en: 'Language and appearance',
    },
    changes: [
      {
        kind: 'new',
        ko: '한국어와 영어, 라이트 모드와 다크 모드 중 원하는 조합을 고르거나 시스템 설정을 따를 수 있게 됐어요.',
        en: 'The app added Korean and English, light and dark themes, and the option to follow system preferences.',
      },
      {
        kind: 'improved',
        ko: '앱을 다시 열어도 메뉴, 알림, 날짜 표시에 선택한 언어를 유지했어요.',
        en: 'Menus, notifications and dates kept your language preference across restarts.',
      },
    ],
  },
  {
    version: 'v26.1026.1',
    date: '2026-10-26',
    title: {
      ko: '폴더 단위로 스킬 숨기기',
      en: 'Hide folders in Rig',
    },
    changes: [
      {
        kind: 'new',
        ko: '폴더를 숨기면 하위 폴더와 나중에 추가한 스킬까지 목록에서 숨겨졌어요.',
        en: 'Hiding a folder also hid its subfolders and any skills added later.',
      },
      {
        kind: 'improved',
        ko: '폴더를 다시 표시해도 따로 숨겨 둔 스킬은 그대로 숨겼어요. 파일과 에이전트의 접근 권한은 바뀌지 않았어요.',
        en: 'Showing a folder again kept individually hidden skills out of view. Files and agent access stayed unchanged.',
      },
    ],
  },
  {
    version: 'v26.1025.1',
    date: '2026-10-25',
    title: {
      ko: '간결해진 스킬 목록',
      en: 'A simpler skill list',
    },
    changes: [
      {
        kind: 'improved',
        ko: '전역 스킬을 먼저 보여주고, 프로젝트와 하위 폴더는 필요할 때 펼쳐볼 수 있게 했어요.',
        en: 'Global skills appeared first, with projects and nested folders available on demand.',
      },
      {
        kind: 'new',
        ko: '스킬 메뉴에서 지침 본문을 복사하거나 파일을 옮기지 않고 목록에서 숨길 수 있게 됐어요.',
        en: 'The skill menu added actions to copy the instructions or hide a skill without moving its files.',
      },
    ],
  },
  {
    version: 'v26.806.1',
    date: '2026-08-06',
    title: {
      ko: '스킬 업데이트 오류 수정',
      en: 'A fix for skill updates',
    },
    changes: [
      {
        kind: 'fixed',
        ko: 'Node.js가 설치돼 있어도 Rig가 실행 경로를 찾지 못해 스킬 업데이트에 실패하던 문제를 고쳤어요.',
        en: 'Fixed an issue where Rig could not find an installed copy of Node.js during a skill update.',
      },
    ],
  },
  {
    version: 'v26.804.1',
    date: '2026-08-05',
    title: {
      ko: '앱과 스킬 업데이트 안정성 개선',
      en: 'More reliable updates',
    },
    changes: [
      {
        kind: 'fixed',
        ko: '이전 버전에서 새 버전의 설치 파일을 찾지 못하던 문제를 고쳤어요.',
        en: 'Fixed an issue that prevented older versions of Rig from locating the update package.',
      },
      {
        kind: 'improved',
        ko: '스킬의 업데이트 과정과 상세 화면을 다듬고, 앱 업데이트에 실패하면 원인을 로그에 남기도록 했어요.',
        en: 'Improved skill updates and the details view. Rig also started logging the reasons for failed app updates.',
      },
    ],
  },
  {
    version: 'v26.8.31',
    date: '2026-08-04',
    title: {
      ko: '에이전트별 스킬 관리',
      en: 'Skills across agents',
    },
    changes: [
      {
        kind: 'new',
        ko: '에이전트별로 설치한 스킬과 저장 위치를 확인하고 다른 에이전트로 복사할 수 있게 됐어요.',
        en: 'You could see which skills each agent had installed, find their folders and copy skills between agents.',
      },
      {
        kind: 'fixed',
        ko: 'Claude Code 플러그인이 설치되지 않던 문제를 고쳤어요.',
        en: 'Fixed an installation issue with the Claude Code plugin.',
      },
    ],
  },
  {
    version: 'v26.6.231',
    date: '2026-06-23',
    title: {
      ko: '플러그인 설치 오류 수정',
      en: 'Plugin installation fix',
    },
    changes: [
      {
        kind: 'fixed',
        ko: '플러그인 설치에 필요한 명령어를 찾지 못해 설치가 중단되던 문제를 고쳤어요.',
        en: 'Fixed an issue that interrupted plugin setup when Rig could not locate the required command.',
      },
    ],
  },
  {
    version: 'v26.6.23',
    date: '2026-06-22',
    title: {
      ko: '배포 파일 업데이트',
      en: 'Release package update',
    },
    changes: [
      {
        kind: 'improved',
        ko: 'v26.6.22와 기능은 같아요. 앱 버전과 자동 업데이트용 파일 정보를 갱신했어요.',
        en: 'This build updated the version number and auto-update metadata. Features were unchanged from v26.6.22.',
      },
    ],
  },
  {
    version: 'v26.6.22',
    date: '2026-06-22',
    title: {
      ko: '스킬 사용 내역과 삭제',
      en: 'Skill usage and deletion',
    },
    changes: [
      {
        kind: 'new',
        ko: '스킬 상세 화면에서 사용 내역을 확인하고 필요 없는 스킬을 삭제할 수 있게 됐어요.',
        en: 'The details view added usage history and the option to delete a skill.',
      },
      {
        kind: 'improved',
        ko: '플러그인 설치를 자동화하고 Claude Code에서 같은 작업이 두 번 기록되던 문제를 고쳤어요.',
        en: 'Automated plugin installation and prevented duplicate events from Claude Code.',
      },
    ],
  },
  {
    version: 'v26.6.4',
    date: '2026-06-04',
    title: {
      ko: 'Rig로 만나는 첫 버전',
      en: 'The first Rig release',
    },
    changes: [
      {
        kind: 'new',
        ko: 'Rig라는 이름으로 첫 Mac 앱을 배포했어요. 앱 안에서 새 버전이 있는지 확인할 수 있게 됐어요.',
        en: 'This was the first Mac release under the Rig name. It added an in-app update dialog.',
      },
      {
        kind: 'improved',
        ko: '같은 이름의 스킬이 여러 경로에 있어도 목록에 한 번만 표시했어요.',
        en: 'Skills with the same name appeared once, even when found in several folders.',
      },
    ],
  },
];

export function getReleases(locale: Locale) {
  // Each date already represents a calendar day in Korea.
  const format = new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
  return releases.map(({ version, date, title, changes, diff }) => ({
    version,
    date,
    dateLabel: format.format(new Date(date)),
    title: title[locale],
    diff: diff?.[locale],
    groups: changeKinds
      .map(kind => ({
        kind,
        items: changes
          .filter(item => item.kind === kind)
          .map(item => item[locale]),
      }))
      .filter(group => group.items.length),
  }));
}
