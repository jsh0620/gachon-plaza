// 바로가기(Dock)와 학과 목록 설정 - 주소는 여기서만 수정하면 됩니다.
window.SCHOOL_URL = 'https://www.gachon.ac.kr/sites/kor/index.do';

// icon: icons 객체의 키, tone: 학교 색상 계열 (cobalt/sky/green/orange)
window.DOCK = [
  { id: 'portal',   name: '포털',     url: 'https://portal.gachon.ac.kr/',                         icon: 'home',     tone: 'cobalt' },
  { id: 'cyber',    name: '사캠',     url: 'https://cyber.gachon.ac.kr/',                          icon: 'monitor',  tone: 'sky' },
  { id: 'wind',     name: 'WIND',     url: 'https://wind.gachon.ac.kr/',                           icon: 'wind',     tone: 'green' },
  { id: 'dept',     name: '학과',     url: null, popover: 'dept',                                 icon: 'building', tone: 'orange' },
  { id: 'timetable',name: '시간표',   url: 'https://info.gachon.ac.kr/ssu/showTimetable.do',       icon: 'calendar', tone: 'cobalt' },
  { id: 'everytime',name: '에타',     url: 'https://everytime.kr/',                                icon: 'chat',     tone: 'sky' },
  { id: 'library',  name: '도서관',   url: 'https://lib.gachon.ac.kr/exsignon/sso/sso_index.jsp',  icon: 'book',     tone: 'green' },
  { id: 'dining',   name: '학식',     url: 'https://www.gachon.ac.kr/kor/1158/subview.do',         icon: 'bowl',     tone: 'orange' },
];

// url이 null이면 "주소 추가 필요"로 표시됩니다. (학과 목록은 가나다순이 아니어도 자동 정렬)
window.DEPTS = [
  { name: '컴퓨터공학과',   url: 'https://www.gachon.ac.kr/sites/ce/index.do' },
  { name: '소프트웨어학과', url: null },
  { name: '전자공학과',     url: null },
  { name: '경영학과',       url: null },
  { name: '식품영양학과',   url: null },
  { name: '산업경영공학과', url: null },
];

window.ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  monitor: 'M3 5h18v11H3zM8 20h8M12 16v4',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8',
  building: 'M4 21V5l8-3 8 3v16M2 21h20M9 9h2M13 9h2M9 13h2M13 13h2M10 21v-4h4v4',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M12 14h2M16 14h2M8 17h2M12 17h2',
  chat: 'M4 5h16v11H9l-5 4z',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4',
};
