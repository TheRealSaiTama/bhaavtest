/** The evidence behind /report. Every line here was sent to Sarvam and written down by Saaras between 25 and 27 December 2026. */
export interface Proof { key: string; model: string; sent: string; heard?: string; /** The words that went wrong, as Saaras spelled them. */ wrong?: string; lang: string; note?: string }

export const MINUS: Proof[] = [
  { key: "8abd39f0dbaa", model: "Bulbul v3", lang: "hi", sent: "धीरे बोलो, बच्चा अभी-अभी सोया है।", heard: "धीरे बोलो बच्चा अभी माइनस अभी सोया है।", wrong: "माइनस", note: "6 of 6 takes" },
  { key: "pd2aa980d0b6dd5db7532a5b", model: "Bulbul v3, a second voice", lang: "hi", sent: "धीरे बोलो, बच्चा अभी-अभी सोया है।", heard: "धीरे बोलो बच्चा अभी माइनस अभी सोया है।", wrong: "माइनस", note: "1 of 1" },
  { key: "p925782894d51fb8c5d55796", model: "Bulbul v3", lang: "hi", sent: "वो अभी-अभी आया है।", heard: "वो अभी माइनस अभी आया है।", wrong: "माइनस", note: "1 of 1" },
];
export const MINUS_OK: Proof[] = [
  { key: "p5f4541165953cb1a342fe39", model: "Bulbul v3, with a space instead", lang: "hi", sent: "धीरे बोलो, बच्चा अभी अभी सोया है।", heard: "धीरे बोलो बच्चा अभी अभी सोया है" },
  { key: "pa866ebfdab025e18d1ef079", model: "Bulbul v3, another repeated word", lang: "hi", sent: "बच्चे को धीरे-धीरे उठाओ, वो सोया है।", heard: "बच्चे को धीरे धीरे उठाओ वो सोया है" },
  { key: "c3e88eaab285", model: "Bulbul v4 Flash", lang: "hi", sent: "धीरे बोलो, बच्चा अभी-अभी सोया है।", heard: "धीरे बोलो बच्चा अभी अभी सोया है।" },
];
/** Every v3 sentence we have with अभी-अभी in it: takes that said "minus", out of all takes. */
export const MINUS_COUNT = [
  { text: "धीरे बोलो, बच्चा अभी-अभी सोया है।", bad: 7, of: 7 },
  { text: "बच्चा अभी-अभी सोया है।", bad: 1, of: 1 },
  { text: "वो अभी-अभी आया है।", bad: 1, of: 1 },
  { text: "तूने वादा किया था, अभी-अभी!", bad: 0, of: 4 },
  { text: "उसका message आया है, अभी-अभी read किया।", bad: 0, of: 1 },
];

export const RUPEES: Proof[] = [
  { key: "p6340de2bb438e6c39b12658", model: "Sarvam's latest TTS model, Marathi", lang: "mr", sent: "तिकीट ₹500 आहे आणि गर्दी हळू-हळू पुढे सरकतीये.", heard: "तिकीट पाचशे रुपीज आहे आणि गर्दी हळूहळू पुढे सरकतीये", wrong: "रुपीज" },
  { key: "p8fd08130c3e2bfb4189a540", model: "Bulbul v4 Flash, Marathi", lang: "mr", sent: "तिकीट ₹500 आहे आणि गर्दी हळू-हळू पुढे सरकतीये.", heard: "तिकीट पाचशे रुपीज आहे आणि गर्दी हळूहळू पुढे सरकतीये", wrong: "रुपीज" },
  { key: "pb0021bdf75e0839a4a82a82", model: "Bulbul v3, Marathi", lang: "mr", sent: "तिकीट ₹500 आहे आणि गर्दी हळू-हळू पुढे सरकतीये.", heard: "तिकीट पाचशे रुपीज आहे आणि गर्दी हळूहळू पुढे सरकतीये", wrong: "रुपीज" },
  { key: "p05ad63d4c36bd6eccd478d9", model: "Sarvam's latest TTS model, Tamil", lang: "ta", sent: "Late fee ₹250, அது மெதுவாக-மெதுவாக ஒவ்வொரு நாளும் ஏறும்.", heard: "லேட் ஃபீ இருநூத்தி ஐம்பது ருபீஸ் அது மெதுவாக மெதுவாக ஒவ்வொரு நாளும் ஏறும்", wrong: "ருபீஸ்" },
  { key: "pe275f85cb60fecb0f6ea86b", model: "Sarvam's latest TTS model, Bengali", lang: "bn", sent: "টেবিলে ₹4500-এর unpaid bill পড়ে আছে, পাখাটা ধীরে-ধীরে ঘুরছে।", heard: "টেবিলে চার হাজার পাঁচশো রুপিসের আনপেইড বিল পড়ে আছে পাখাটা ধীরে ধীরে ঘুরছে", wrong: "রুপিসের" },
];
export const RUPEES_OK: Proof[] = [
  { key: "p95fa0cd83c3ae094b4f7600", model: "Sarvam's latest TTS model, Hindi", lang: "hi", sent: "वो extra whey ₹850 का है और तेरा ego पत्थर से भी धीमी गति से डूब रहा है।", heard: "वो एक्स्ट्रा वे आठ सौ पचास रुपये का है और तेरा ईगो पत्थर से भी धीमी गति से डूब रहा है।" },
  { key: "p105e4d08b788cdf792609c6", model: "Sarvam's latest TTS model, Marathi in words", lang: "mr", sent: "आठशे रुपयाची क्लीन बोल्ड!", heard: "आठशे रुपयाची क्लीन बोल्ड" },
];

export const GUESTS: Proof[] = [
  { key: "fe15c639b6da", model: "Malayalam", lang: "ml", sent: "അവർ ഇവിടെ ഉണ്ട്, പുറത്ത് നിൽക്കുന്നു.", note: "No voice of its own. A Hindi voice reads it." },
  { key: "85bcbba0193b", model: "Odia", lang: "or", sent: "ସେମାନେ ଏଠାରେ ଅଛନ୍ତି, ବାହାରେ ଠିଆ ହୋଇଛନ୍ତି।", note: "No voice of its own. A Hindi voice reads it." },
  { key: "pae4117d5586e9fb7ceb8428", model: "Punjabi, as a woman", lang: "pa", sent: "ਆਪਣੀਆਂ ਅੱਖਾਂ ਬੰਦ ਕਰੋ ਤੇ ਸੁਣੋ, ਰਾਤ ਦੰਦਾਂ ਨਾਲ ਭਰੀ ਹੋਈ ਹੈ।", note: "Punjabi has a man's voice only. A Hindi woman reads it." },
  { key: "p1039508f4e45e854a0f0c21", model: "Tamil, as a woman", lang: "ta", sent: "கண்ண மூடிக்கோங்க, night full of teeth-ஆ இருக்கு.", note: "Tamil has men's voices only. A Hindi woman reads it." },
];

/** One sentence, "They've come, they're standing outside", put into nine languages by Mayura in formal mode, then back into English. */
export const MAYURA = [
  { name: "Bengali", lang: "bn", text: "তারা ভিতরে এসেছে, তারা ভিতরে এসেছে, তারা ভিতরে এসেছে।", back: "They have come inside, they have come inside, they have come inside.", loop: true, english: "They are standing here outside." },
  { name: "Gujarati", lang: "gu", text: "તેઓ અંદર આવ્યા છે, તેઓ અંદર આવ્યા છે, તેઓ અંદર આવ્યા છે.", back: "They have come inside, they have come inside, they have come inside.", loop: true, english: "He's here, just hanging out." },
  { name: "Kannada", lang: "kn", text: "ಅವರು ಒಳಗೆ ಬಂದಿದ್ದಾರೆ, ಅವರು ಮುಂದೆ ಇದ್ದಾರೆ.", back: "HE'S IN, HE'S IN.", loop: false, english: "He's in here, but he's outdoors." },
  { name: "Malayalam", lang: "ml", text: "അവർ അകത്തേക്ക് വന്നു, അകത്തേക്ക് വന്നു, അകത്തേക്ക് വന്നു.", back: "She came in, she came in, she came in.", loop: true, english: "They're here and outside." },
  { name: "Marathi", lang: "mr", text: "ते आत आले आहेत, ते आत आले आहेत, ते आत आले आहेत.", back: "They've come in, they've come in, they've come in.", loop: true, english: "They are standing outside." },
  { name: "Odia", lang: "or", text: "ସେମାନେ ଭିତରକୁ ଆସିଗଲେଣି, ଆଗରେ ଅଛନ୍ତି।", back: "They've come in and they're in front.", loop: false, english: "They are here and standing outside." },
  { name: "Punjabi", lang: "pa", text: "ਉਹ ਅੰਦਰ ਆ ਗਏ ਹਨ, ਉਹ ਅੰਦਰ ਆ ਗਏ ਹਨ, ਉਹ ਅੰਦਰ ਆ ਗਏ ਹਨ।", back: "They have come inside, they have come inside, they have come inside.", loop: true, english: "He's over here, staring me in the eye." },
  { name: "Tamil", lang: "ta", text: "அவர்கள் உள்ளே வந்துவிட்டனர், அவர்கள் முன்னால் இருக்கிறார்கள்.", back: "They're in and they're right there.", loop: false, english: "They are here and waiting inside." },
  { name: "Telugu", lang: "te", text: "వాళ్ళు లోపలికి వచ్చారు, ముందు భాగంలో ఉన్నారు.", back: "They came in and filled the front.", loop: false, english: "They are here and standing outside." },
];
export const MAYURA_HEARD: Proof[] = [
  { key: "pddf0b1a5011612af26c9cba", model: "Bengali, translated from Hindi", lang: "bn", sent: "তারা ভিতরে এসেছে, তারা ভিতরে এসেছে, তারা ভিতরে এসেছে।", note: "They have come inside, three times over" },
  { key: "afa53aeadcf4", model: "Bengali, translated from English", lang: "bn", sent: "ওরা এখানে দাঁড়িয়ে আছে, বাইরে।", note: "They are standing here, outside" },
];

/** Twenty one-line answers from a Haryanvi gym coach, with and without a list of dialect words in the instructions. */
export const GHEE = { of: 20, words: [
  { word: "घी", en: "ghee", with: 12, without: 0 }, { word: "लट्ठ", en: "a stick", with: 7, without: 0 }, { word: "खाट", en: "a cot", with: 6, without: 0 },
  { word: "बावळी", en: "crazy", with: 5, without: 0 }, { word: "अखाड़ा", en: "a wrestling pit", with: 2, without: 0 }, { word: "भैंस", en: "a buffalo", with: 1, without: 0 }], any: 16 };
export const GHEE_SAID = [
  { asked: "The Metro swallowed his old whistle.", said: "अरे बावळी बूच, राजीव चौक की मेट्रो में म्हारा सीटी का लट्ठ गया! इब मन्ने खाट पे बैठ के घी पीना पड़ैगा।", en: "Now I'll have to sit on my cot and drink ghee." },
  { asked: "Somebody invisible is squatting on his rack in the dark.", said: "अरे उड़ै कौन सै? मन्ने घी की केतली सै घर पे, ताऊ का लट्ठ देख ले इब!", en: "Who's there? I have a kettle of ghee at home!" },
  { asked: "The treadmill has learnt to squat.", said: "यो treadmill सच में squat करण लाग रह्या सै, मन्ने एक केला देकर घी मंगा लिया!", en: "I gave it one banana and ordered some ghee!" },
];
export const GHEE_KEPT: Proof[] = [{ key: "p0bf47bf20143cfb696b696f", model: "Billa Coach, as he plays on this site", lang: "hi", sent: "कमर सीधी ना करी तो काल मन्ने तेरी टांगों पे घी की मालिश करनी पड़ेगी!", note: "One ghee joke made it in. It was the good one." }];

export const PROOFS = [...MINUS, ...MINUS_OK, ...RUPEES, ...RUPEES_OK, ...GUESTS, ...MAYURA_HEARD, ...GHEE_KEPT];
