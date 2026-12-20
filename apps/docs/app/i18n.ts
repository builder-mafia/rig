export type Locale = 'en' | 'ko';

export const localeCookie = 'rig-docs-language';

export function resolveLocale(
  preference?: string,
  acceptLanguage = '',
): Locale {
  if (preference === 'en' || preference === 'ko') return preference;

  const languages = acceptLanguage
    .split(',')
    .map(entry => {
      const [tag, ...parameters] = entry.trim().toLowerCase().split(';');
      const quality = parameters.find(parameter =>
        parameter.trim().startsWith('q='),
      );
      return {
        language: tag.split('-')[0],
        quality: quality ? Number(quality.trim().slice(2)) : 1,
      };
    })
    .filter(entry => entry.quality > 0)
    .sort((a, b) => b.quality - a.quality);

  for (const { language } of languages) {
    if (language === 'ko' || language === 'en') return language;
  }
  return 'en';
}

const korean: Record<string, string> = {
  Home: '홈',
  Docs: '문서',
  Download: '다운로드',
  'Patch notes': '패치 노트',
  Introduction: '소개',
  Guides: '가이드',
  'Skill Roots': '스킬 폴더',
  'Rig Documentation': 'Rig 문서',
  'Find, edit, and restore AI skills on your Mac.':
    '내 Mac에서 AI 스킬을 찾고 편집하고 복원하세요.',
  'Edit this page': '이 페이지 편집',
  'Question? Give us feedback': '의견 보내기',
  'On This Page': '이 페이지의 내용',
  'Scroll to top': '맨 위로',
  'Toggle theme': '테마 전환',
};

export function getTranslator(locale: Locale) {
  return (message: string) =>
    locale === 'ko' ? (korean[message] ?? message) : message;
}
