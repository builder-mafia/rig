import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useText } from '@/lib/translations';
import { api, basename, filesKey, type SkillFile } from '../api';
import type { DropTarget } from '../useFileDrop';
import { Icon } from './Controls';
import { fileIcon } from './ReferenceView';

export type BrowserProps = {
  file?: SkillFile;
  drop?: DropTarget;
  openFile: (file: SkillFile | undefined) => void;
};
type TreeProps = BrowserProps & { name: string; dir: string };
function Directory({ name, dir, file, drop, openFile }: TreeProps) {
  const t = useText();
  const { data, isError, refetch } = useQuery({
    queryKey: filesKey(name, dir),
    queryFn: () => api.files(name, dir),
    staleTime: 3000,
    refetchOnWindowFocus: true,
  });
  const target = drop?.dir === dir;
  if (isError && !data)
    return (
      <button
        type='button'
        className='tree-error'
        onClick={() => void refetch()}
      >
        {t('파일 목록 다시 불러오기', 'Reload files')}
      </button>
    );
  if (!data?.length && !target && !file && !dir) return null;
  return (
    <div className='file-tree' data-drop-dir={dir}>
      {!dir && (
        <button
          type='button'
          data-selected={!file}
          className='tree-row'
          onClick={() => openFile(undefined)}
        >
          <Icon name='file' size={16} />
          <span>SKILL.md</span>
        </button>
      )}
      {data?.map(item =>
        item.kind === 'folder' ? (
          <Folder
            key={item.path}
            name={name}
            dir={item.path}
            file={file}
            drop={drop}
            openFile={openFile}
          />
        ) : (
          <button
            key={item.path}
            type='button'
            title={item.path}
            data-selected={item.path === file?.path}
            className='tree-row'
            onClick={() => openFile(item)}
          >
            <Icon name={fileIcon(item)} size={16} />
            <span>{basename(item.path)}</span>
          </button>
        ),
      )}
      {target && (
        <div className='tree-row incoming'>
          <Icon name='add' size={16} />
          <span>
            {drop.paths.length > 1
              ? t(
                  '파일 ' + drop.paths.length + '개',
                  drop.paths.length + ' files',
                )
              : basename(drop.paths[0] ?? '') || t('파일 추가', 'Add file')}
          </span>
        </div>
      )}
    </div>
  );
}
function Folder(props: TreeProps) {
  const { dir, drop, file } = props;
  const [manual, setManual] = useState<{ open: boolean; file?: string }>();
  const target = drop?.dir === dir;
  const contains = file?.path.startsWith(dir + '/') ?? false;
  const expanded =
    target ||
    drop?.dir.startsWith(dir + '/') ||
    (manual && (!contains || manual.file === file?.path)
      ? manual.open
      : contains);
  return (
    <>
      <button
        type='button'
        className='tree-row folder'
        data-drop-dir={dir}
        data-target={target}
        aria-expanded={expanded}
        onClick={() => setManual({ open: !expanded, file: file?.path })}
      >
        <Icon name={expanded ? 'down' : 'chev'} size={12} />
        <Icon name={expanded ? 'folder-open' : 'folder'} size={16} />
        <span>{basename(dir)}</span>
      </button>
      {expanded && <Directory {...props} />}
    </>
  );
}
export function FileTree(props: BrowserProps & { name: string }) {
  return <Directory {...props} dir='' />;
}
export function DropOverlay({
  drop,
  name,
}: {
  drop?: DropTarget;
  name: string;
}) {
  const t = useText();
  if (!drop) return null;
  return (
    <output className='drop-overlay'>
      <span className='drop-icon'>
        <Icon name='upload' size={28} />
      </span>
      <strong>{t('파일을 여기에 놓으세요', 'Drop files here')}</strong>
      <span>
        <Icon name='folder-open' size={18} />
        {[name, ...drop.dir.split('/').filter(Boolean)].join(' / ')}
      </span>
    </output>
  );
}
