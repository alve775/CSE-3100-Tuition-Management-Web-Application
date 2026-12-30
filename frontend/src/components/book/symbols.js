// Which gold symbol belongs to which words in a course's title or category, in English
// and Bangla. The first match wins. BookSymbol.jsx draws them.
// \b means the start or end of a word, so that "logic" does not match "biological".
const words = [
  ["atom", /physics|quantum|পদার্থ/],
  ["ring", /chemi|রসা/],
  ["leaf", /biolog|botan|environment|agricultur|জীববি|উদ্ভিদ|কৃষি/],
  ["bars", /statistic|business|econom|\baccount|financ|\bmarket|পরিসংখ্যান|হিসাব|ব্যবসা|অর্থনীতি/],
  ["gate", /\blogic|electr|circuit|hardware|ইলেকট্র/],
  ["tree", /\bdata|algorithm|ডেটা|অ্যালগরিদম/],
  ["sphere", /\bmath|algebra|calculus|geometr|trigonometr|গণিত|জ্যামিতি|ক্যালকুলাস/],
  ["code", /\bweb|programming|coding|software|\bapps?\b|javascript|python|\bjava\b|\bhtml|\bcss|\breact\b|প্রোগ্রাম|কোডিং|ডেভেলপ/],
  ["lines", /english|bangla\b|writing|language|literature|grammar|বাংলা(?!দেশ)|ইংরেজি|সাহিত্য|ব্যাকরণ/],
];

// The title says more than the category, so it goes first:
// "Data Structures" in the category "Programming" gets the tree.
export function symbolFor({ title, category }) {
  for (const text of [title, category]) {
    // Some Bangla letters can be stored in two ways. normalize() picks one of them.
    const match = words.find(([, pattern]) => pattern.test(text.toLowerCase().normalize("NFC")));
    if (match) return match[0];
  }
  return "star";
}
