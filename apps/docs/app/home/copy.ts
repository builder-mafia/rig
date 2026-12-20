import type { Locale } from '../i18n';

type Pair = readonly [string, string];
type HomeCopy = {
  title: string;
  headline: Pair;
  description: Pair;
  takeaway: string;
  facts: Pair[];
  features: Pair[];
  questions: Pair[];
};

export const home: Record<Locale, HomeCopy> = {
  ko: {
    title: 'Rig — Mac용 AI 스킬 편집기',
    headline: ['AI에게 맡긴 일,', '왜 또 내가 고칠까요'],
    description: [
      'AI가 읽는 스킬 파일, 어디서 찾고 어떻게 고칠지 막막하죠?',
      'Rig에서 스킬을 한눈에 보고, 지침을 고치고, 변경 기록까지 관리하세요.',
    ],
    takeaway: 'AI가 일하는 방식은 이제 내가 정해요.',
    facts: [
      ['오픈 소스', 'GPL-3.0'],
      ['로컬 저장', '내 Mac에서 편집'],
      ['마크다운', 'SKILL.md'],
      ['무료', '가입 없이 사용'],
    ],
    features: [
      [
        '스킬 찾기',
        'skills.sh에서 필요한 스킬을 검색하세요. 원문과 함께 설치할 파일을 확인한 뒤 내 Mac에 추가할 수 있어요.',
      ],
      [
        '지침 편집',
        '“요약은 세 문장으로”처럼 매번 덧붙이던 조건을 적어두세요. 입력한 내용은 자동으로 저장돼요.',
      ],
      [
        '변경 비교와 복원',
        '마지막으로 잘 작동했던 버전과 지금의 지침을 나란히 비교하세요. 기록에 남은 버전으로 돌아갈 수 있어요.',
      ],
      [
        '스킬 공유',
        '다듬은 지침을 마크다운으로 복사하세요. 동료가 AI에게 바로 건넬 수 있는 설치 요청 문구도 복사할 수 있어요.',
      ],
    ],
    questions: [
      [
        'AI 스킬이 뭔가요?',
        'AI가 특정 작업을 할 때 참고하는 지침이에요. 예를 들어 회의록 스킬에 “결정 사항부터 쓰고, 할 일마다 담당자와 기한을 표시해 줘”라고 적어둘 수 있어요.',
      ],
      [
        'Rig에서 스킬을 고치면 모든 AI에 적용되나요?',
        'Rig는 내 Mac의 ~/.agents/skills 폴더에 있는 SKILL.md를 수정해요. 사용하는 에이전트가 이 폴더에서 스킬을 읽어야 변경한 지침을 쓸 수 있어요. 위 애니메이션은 가상의 대화 예시예요.',
      ],
      [
        '스킬을 처음 쓰려면 어떻게 하나요?',
        'Rig 왼쪽 아래에서 ‘스킬 둘러보기’를 여세요. 원하는 작업을 검색하고 지침과 출처, 함께 설치할 파일을 확인한 뒤 ‘내 Mac에 설치’를 누르세요.',
      ],
      [
        '인터넷 없이도 쓸 수 있나요?',
        '이미 설치한 스킬은 오프라인에서도 편집하고 이전 버전으로 복원할 수 있어요. 새 스킬을 검색하거나 설치할 때, 앱 업데이트를 확인할 때는 인터넷 연결이 필요해요.',
      ],
      [
        '이전 버전으로 복원하면 지금 쓴 내용은 사라지나요?',
        '복원하기 전에 지금 내용을 변경 기록에 남겨요. 필요하면 다시 복원할 수 있어요. 변경 기록은 내 Mac의 ~/.rig/history 폴더에 저장돼요.',
      ],
      [
        'Windows에서도 쓸 수 있나요?',
        'Windows용 Rig는 준비 중이에요. 지금은 Apple 칩이 탑재된 Mac에서 사용할 수 있어요.',
      ],
    ],
  },
  en: {
    title: 'Rig — An AI skill editor for Mac',
    headline: ['Why am I redoing', 'my AI’s work'],
    description: [
      'It’s hard to steer AI when you can’t find or edit its skill files.',
      'Use Rig to review your skills, edit instructions, and track changes.',
    ],
    takeaway: 'You decide how your AI works.',
    facts: [
      ['Open source', 'GPL-3.0'],
      ['Local first', 'On your Mac'],
      ['Markdown', 'SKILL.md'],
      ['Free', 'No account'],
    ],
    features: [
      [
        'Discover skills',
        'Search skills.sh for the job at hand. Read the instructions and see which files come with a skill before you install it.',
      ],
      [
        'Edit instructions',
        'Add the directions you keep repeating, like “Keep summaries to three sentences.” Rig saves your edits as you type.',
      ],
      [
        'Compare and restore',
        'Compare your current instructions with a version that worked well. Restore it without losing your latest edits.',
      ],
      [
        'Share your skills',
        'Copy the Markdown or share an install prompt that a teammate can give to their agent.',
      ],
    ],
    questions: [
      [
        'What’s an AI skill?',
        'A skill is a set of instructions an agent can reuse for a specific task. A meeting notes skill might say “Start with decisions, then list each action with its owner and due date.”',
      ],
      [
        'Does editing a skill change every AI app?',
        'Rig edits SKILL.md files in ~/.agents/skills on your Mac. Your agent needs to read skills from that folder to use your changes. The messages above are fictional examples.',
      ],
      [
        'How do I install my first skill?',
        'Open Explore skills at the bottom of the sidebar. Search for a task, review the source, instructions, and included files, then choose Install on Mac.',
      ],
      [
        'Can I use Rig offline?',
        'Yes. Edit installed skills, compare versions, and restore them offline. Searching for new skills, installing them, and checking for updates require a connection.',
      ],
      [
        'What happens to my edits when I restore a version?',
        'Rig saves your current instructions before restoring an older version. You can bring them back from History. Versions are stored in ~/.rig/history on your Mac.',
      ],
      [
        'Is Rig available for Windows?',
        'Windows support is in the works. Rig currently runs on Macs with Apple silicon.',
      ],
    ],
  },
};
