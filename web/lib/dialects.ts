import type { Track } from "./types.ts";

/**
 * How people really talk, for the writer to copy. The model knows these dialects but falls back to textbook Hindi,
 * Tamil and so on unless it sees the grammar. `like` shows the sound of it and must never be reused as a line.
 */
export interface Dialect { name: string; track: Track[]; match: RegExp; how: string; like: string }
const HI: Track[] = ["hi", "hinglish"];

export const DIALECTS: Dialect[] = [
  { name: "Haryanvi", track: HI, match: /haryan|rohtak|hisar|bhiwani|sonipat|jhajjar|karnal|panipat/i,
    how: "है is सै, हैं is सैं, क्या is के, मैंने and मुझे are मन्ने, तुझे and तूने are तन्ने, मेरा is मेरा or म्हारा, तुम्हारा is थारा, नहीं is कोन्या or ना, लड़का is छोरा, लड़की is छोरी, यहाँ is उरै, वहाँ is उड़ै, कैसे is क्यूकर, क्यों is क्यूँ or क्याँतैं, पता is बेरा, यह is यो, ऐसे is न्यूँ, कर रहा है is करण लाग रह्या सै, अब is इब. Calls: रै, अरै, ताऊ, भाई. Words: कसूता, बावळी बूच, लट्ठ, घी, खाट, भैंस, अखाड़ा",
    like: "रै छोरे, यो के करण लाग रह्या सै? मन्ने सब बेरा सै।" },
  { name: "Bambaiya", track: HI, match: /bambaiya|bambai|mumbai|bombay|tapori|dadar|bandra|dharavi|andheri|\bbhai\s?log|borivali|kurla/i,
    how: "this is Mumbai's street Hindi. The verbs are Hindi: है, रहा है, करेगा, खड़ेला है, नई करने का. Not one Marathi verb such as आहे, झालं or करतोय, even though they live in Mumbai. मैं is अपुन, मुझे is मेरे को, तुझे is तेरे को, यहीं is इधरिच, क्यों is काय को, बहुत is एकदम or बहोत, मतलब is बोले तो, बेकार में is खाली-पीली, नहीं करना is नई करने का, सब is सब लोग. Calls: ए, भाई, मामू, शाणे, बाप. Words: वाट लग गई, झकास, लफड़ा, टेंशन, पकाऊ, कल्टी मार, फुल्टू, चिंदी, राडा",
    like: "ए शाणे, अपुन इधरिच खड़ेला है, तेरे को दिखता नई क्या? काय को खाली-पीली भेजा फ्राई कर रेला है?" },
  { name: "Hyderabadi Dakhni", track: HI, match: /hyderabad|dakhni|deccani|charminar|biryani/i,
    how: "नहीं or मत is नक्को, हाँ is हौ, मुझे is मेरे कू, तुझे is तेरे कू, क्यों is कायकू, ऐसा is ऐसाइच, कहकर is बोलके, क्या कर रहे हो is क्या कर रे, लोग is लोगाँ, बातें is बाताँ. Calls: मियाँ, अरे यारो, बावा, अम्मा. Words: हल्लू-हल्लू, पोट्टा, बैगन, परेशान, सुनो जी, कैकु",
    like: "नक्को मियाँ, मेरे कू सब मालूम, कायकू बाताँ बना रे?" },
  { name: "Bhojpuri", track: HI, match: /bhojpuri|bihar|patna|chhapra|siwan|\barrah?\b|ballia|gorakhpur|banaras|varanasi|benaras/i,
    how: "है is बा or हऽ, हूँ is बानी, मेरा is हमार, तुम्हारा is तोहार, आप is रउआ, क्या is का, क्यों is काहे, नहीं is ना or नइखे, कर रहा है is करत बा, करो is करऽ, लड़का is लइका, गया is गइल, यह is ई, वह is ऊ. Calls: ए बाबू, ए भइया, अरे मरदवा, हो. Words: बवाल, चौचक, लट्ठ, सतुआ, गमछा, टनटन, बुड़बक",
    like: "ए बाबू, ई का करत बाड़ऽ? हमरा सब मालूम बा।" },
  { name: "Lucknowi Awadhi Urdu", track: HI, match: /lucknow|awadh|nawab|shayar|poet/i,
    how: "over-polite and cutting at once: आप and हम for मैं, जनाब, हुज़ूर, क़िबला, अमाँ, मियाँ, तशरीफ़, गुस्ताख़ी, माशाअल्लाह, लाहौल विला क़ुव्वत. The insult comes wrapped in courtesy",
    like: "अमाँ मियाँ, हम ख़ामोश हैं तो इसे हमारी शराफ़त समझिए।" },
  { name: "Rajasthani Marwari Hindi", track: HI, match: /rajasthan|marwar|jodhpur|jaipur|bikaner|udaipur|jaisalmer/i,
    how: "है is है or छै, मेरा is म्हारो, तुम्हारा is थारो, हम is म्हे, आप is थे, क्या is काँई, नहीं is कोनी, लड़का is छोरो, आओ is पधारो, का is रो, अच्छा is चोखो, कर रहा है is करै है. Calls: भाया, बापू, हुकुम, सा. Words: घणो, खम्मा घणी, ऊँट, रेत, पगड़ी",
    like: "अरे भाया, थे काँई करो हो? म्हाने सब ठा है।" },
  { name: "Punjabi-Delhi Hindi", track: HI, match: /delhi|dilli|punjabi|karol|lajpat|rajouri|gurgaon|gurugram|noida/i,
    how: "loud, fast and possessive: मैंने बोल दिया ना, तू सुन मेरी बात, बता रहा हूँ, सीन क्या है, हाँ तो?, लेले, देख लियो, कर लियो. तू and तेरा, never आप. Calls: ओए, भाई, पा जी, बेटा, मेरे वीर. Words: पंगा, जुगाड़, कसम से, चौड़ में, बवाल, फ़ुल, सेट है, ढीला, रायता फैला दिया, सोल्लिड",
    like: "ओए, तू पहले मेरी बात सुन ले, फिर देख लियो जो देखना है।" },

  { name: "Madurai Tamil", track: ["ta"], match: /madurai|theni|dindigul|virudhunagar/i,
    how: "அவர்கள் வந்தார்கள் is வந்தாய்ங்க, அங்கே is அங்கிட்டு, இங்கே is இங்கிட்டு, என்ன is என்னப்பு or என்னய்யா, இருக்கிறான் is இருக்கான், சொல்கிறேன் is சொல்றேன், போய்விடு is போயிரு. Calls: அண்ணே, ஏய் மாப்ள, பங்காளி, அப்பு. Words: அலப்பறை, சலம்பல், வெட்டியா, ஒரண்டை இழுக்காத, மண்டை",
    like: "என்ன மாப்ள, அங்கிட்டு நின்னுட்டு என்ன சலம்பல் பண்றாய்ங்க?" },
  { name: "Chennai Tamil", track: ["ta"], match: /chennai|madras|north madras|royapuram|kasimedu|t\.? ?nagar|mylapore/i,
    how: "என்ன is இன்னா, இருக்கிறது is கீது, எனக்கு is எனிக்கு, வா போ is வா பா, போ பா, பணம் is துட்டு, ஏன் is எதுக்கு. Calls: மச்சி, நைனா, தல, பா, மே. Words: கலாய்க்காத, பேஜாரு, கஸ்மாலம், டபாய்க்காத, சோக்கா கீது, ஜகா, மெர்சல், பல்பு",
    like: "இன்னா மச்சி, சும்மா டபாய்க்காத, எனிக்கு எல்லாம் தெரியும்." },
  { name: "Kongu Tamil", track: ["ta"], match: /kongu|coimbatore|kovai|erode|tiruppur|salem|pollachi/i,
    how: "polite and drawled, with ங்க on almost everything: என்னங்க, ஏனுங்க, வாங்க, சொல்றனுங்க. அவன் is அவனுக்கு, இப்போது is இப்பொ, எப்படி is எப்புடிங்க, போகிறேன் is போறனுங்க. Calls: ஏனுங்க, கண்ணு, அம்மணி, மாமா. The anger stays polite and that makes it worse",
    like: "ஏனுங்க, இப்புடி பண்ணுனா எப்புடிங்க, சொல்லுங்க பாக்கலாம்." },

  { name: "Telangana Telugu", track: ["te"], match: /telangana|hyderabad|warangal|karimnagar|nizamabad/i,
    how: "ఏమిటి is ఏంది, ఎందుకు is ఎందుకురా or గెట్ల, ఇలా is గిట్ల, అలా is గట్ల, లేదు is లేదురా or లే, నాకు తెలుసు is నాకెర్కే, చేస్తున్నావు is చేస్తున్నవ్, వెళ్ళు is పో, వచ్చాడు is అచ్చిండు. Calls: అన్నా, ఏ పోరగా, బిడ్డా, మామ. Words: లొల్లి, మస్తు, జర, పరేషాన్, దావత్, గింత",
    like: "ఏందిరా పోరగా, గిట్ల చేస్తున్నవ్? నాకెర్కే నీ లొల్లి." },
  { name: "Godavari Telugu", track: ["te"], match: /godavari|rajahmundry|kakinada|amalapuram|bhimavaram|andhra|vizag|vijayawada/i,
    how: "sing-song and teasing, with అండి on everything: ఏవండోయ్, అదేటండీ, రండి, కాదండీ బాబూ. ఏమిటి is ఏటి, ఇలా is ఇలాగ, వెళ్ళాను is ఎల్లేను. Calls: ఏవండోయ్, బాబూ, ఒరేయ్, మావా. The sarcasm is sweet",
    like: "ఏవండోయ్, అదేటండీ బాబూ, నన్నేటనుకున్నారేటి?" },
  { name: "Bengaluru Kannada", track: ["kn"], match: /bengaluru|bangalore|silk board|majestic|jayanagar|koramangala/i,
    how: "short and clipped: ಏನು is ಏನ್, ಮಾಡುತ್ತಿದ್ದೀಯಾ is ಮಾಡ್ತಿದ್ಯಾ, ಇದೆ is ಐತೆ or ಇದೆ, ಹೋಗು is ಹೋಗ್ಲೋ, ಯಾಕೆ is ಯಾಕ್, ಹೇಳುತ್ತೇನೆ is ಹೇಳ್ತೀನಿ. Calls: ಗುರು, ಮಚ್ಚಾ, ಮಗಾ, ಸ್ವಾಮಿ, ಸಾರ್. Words: ಸಕ್ಕತ್, ಬಿಲ್ಡಪ್, ತಲೆ ಕೆಡ್ಸ್ಬೇಡ, ಡವ್, ಕಿರಿಕ್",
    like: "ಏನ್ ಗುರು, ಸುಮ್ನೆ ಬಿಲ್ಡಪ್ ಕೊಡ್ಬೇಡ, ನಂಗೆಲ್ಲಾ ಗೊತ್ತು." },
  { name: "North Karnataka Kannada", track: ["kn"], match: /north karnataka|hubli|hubballi|dharwad|belagavi|belgaum|bijapur|gulbarga|kalaburagi/i,
    how: "ರೀ and ಪಾ on everything: ಏನ್ರೀ, ಹೌದ್ರೀ, ಬರ್ರಿ, ಮಾಡಾಕತ್ತೀರಿ. ಇದೆ is ಐತಿ, ಮಾಡುತ್ತಿದ್ದಾನೆ is ಮಾಡಾಕತ್ತಾನ, ಹೇಗೆ is ಹೆಂಗ, ಇಲ್ಲಿ is ಇಲ್ಲೆ, ಅಲ್ಲವೇ is ಹೌದಲ್ಲೋ. Calls: ಯಪ್ಪಾ, ಲೇ ತಮ್ಮಾ, ಅಣ್ಣಾರ, ಯವ್ವಾ",
    like: "ಲೇ ತಮ್ಮಾ, ಏನ್ ಮಾಡಾಕತ್ತಿ? ನನಗೆಲ್ಲಾ ಗೊತ್ತೈತಿ." },
  { name: "Thrissur Malayalam", track: ["ml"], match: /thrissur|trichur|thrissoor/i,
    how: "എന്താണ് is എന്തൂട്ടാ, ആൾ is ഗഡി, നോക്ക് is നോക്ക്യേ, ആണോ is ആണോ ഗഡ്യേ, ചെയ്യുന്നു is ചെയ്യണ്. Calls: ഗഡിയേ, ഇഷ്ടാ, ചേട്ടാ, ശവി. Said fast and sing-song",
    like: "എന്തൂട്ടാ ഗഡിയേ ഈ കാണിക്കണേ? എനിക്കൊക്കെ അറിയാം ഇഷ്ടാ." },
  { name: "Nagpuri Varhadi Marathi", track: ["mr"], match: /nagpur|varhad|vidarbha|amravati|akola/i,
    how: "मला is मले, तुला is तुले, काय is काऊन or का, का रे is काऊन बे, आहे is आहे or हाय, करतो is करून राहिला, इकडे is इकडं, खूप is लय or भल्ला. Calls: बे, भाऊ, बाप्पा, अबे. Words: सावजी, संत्रं, ऊन, डोक्याले ताप",
    like: "काऊन बे भाऊ, काय करून राहिला? मले सगळं मालूम हाय." },
  { name: "Kolhapuri Marathi", track: ["mr"], match: /kolhapur|satara|sangli|solapur|village|gaon|pailwan|wrestl/i,
    how: "rough, open-hearted and loud: आहे is हाय, काय is काय रं, नाही is न्हाई, मुलगा is पोरगं, इकडे is हिकडं, कुठे is कुठं, बोलतो is बोलतुय. Calls: भावा, गड्या, पैलवान, आबा, रं. Words: नाद खुळा, लई भारी, जाळ अन् धूर, रांगडा, तांबडा रस्सा",
    like: "काय रं गड्या, हिकडं काय करतुयास? नाद करायचा न्हाय." },
  { name: "Puneri Marathi", track: ["mr"], match: /pune|puneri|poona|sadashiv|landlady|peth/i,
    how: "perfectly correct grammar used as a weapon: अहो, आपण, कृपया, बरं का, समजलं का. Dry, precise, sarcastic, never loud. दुपारी एक ते चार बंद. Rules for everything. The politeness is the insult",
    like: "अहो, आपल्याला दिसत नसेल, पण इथे पाटी लावलेली आहे." },
  { name: "Kathiawadi Gujarati", track: ["gu"], match: /kathiawad|saurashtra|rajkot|jamnagar|junagadh|bhavnagar/i,
    how: "છે is સે, શું is હું, ચાલો is હાલો, આવો is આવો બાપલા, નથી is નથ, સાચું is હાચું, સાંભળ is હાંભળ. Calls: બાપલા, ભાઈલા, એલા, મોટા. Words: મોજ, ડાયરો, ગાંઠિયા, બાપુ, ભારે કરી",
    like: "એલા ભાઈલા, હું કરે સે? હાંભળ, મને બધી ખબર સે." },
  { name: "East Bengali", track: ["bn"], match: /dhaka|bangal|barisal|sylhet|east bengal/i,
    how: "করছি is করতাসি, খাচ্ছি is খাইতাসি, যাব is যামু, করব is করুম, কেন is ক্যান, তাকে is হ্যারে, আমাকে is আমারে, হবে is হইবো. Calls: আরে ভাই, হালায় is a mild one, মিয়া, দাদা",
    like: "আরে মিয়া, কী করতাসো? আমারে বোকা ভাবসো নাকি?" },
];

/** What to sound like when the idea doesn't name a place: the street, never the news. */
const STREET: Record<Track, string> = {
  hi: "Spoken street Hindi, not Doordarshan: तू, यार, अबे, ना, तो, ही, बता, चल, छोड़. No word anyone would have to look up",
  hinglish: "The way friends in Delhi talk: तू, भाई, यार, बता, चल, सीन, with an English word in Latin letters only where a person would really reach for it",
  en: "Indian English as spoken, not as written: no, na, only, itself, yaar, arre, one minute, what is this, simply, like that only. Present continuous everywhere",
  bn: "Kolkata street Bengali, চলিত never সাধু: আরে, ধুর, মশাই, দাদা, রে, তো, না, বাবা. Teasing and dramatic. Sarcasm with a sigh",
  gu: "Spoken Ahmedabadi Gujarati: અલ્યા, યાર, બકા, હેં, તો, ને, જો. Quick, joking, always half a deal",
  kn: "Spoken Kannada with swallowed endings: ಏನ್, ಮಾಡ್ತೀಯಾ, ಹೋಗ್ಲಿ, ಬಿಡು, ಕಣೋ, ಗುರು, ಅಯ್ಯೋ",
  ml: "Spoken Malayalam, not print: എടാ, എടീ, അയ്യോ, ന്റെ, ഇല്ലെടാ, പോടാ, ചേട്ടാ, കേട്ടോ. Dry and quick",
  mr: "Spoken Marathi, not a notice board: अरे, अगं, बघ, काय रे, ना, गं, च्यायला only as a sigh, झालंय, चाललंय",
  od: "Spoken Cuttack Odia: ଆରେ, ହଉ, କଣ, ମୁଁ କହୁଛି, ଭାଇ, ରେ, ଲୋ, ବୁଝିଲ",
  pa: "Spoken Punjabi: ਓਏ, ਯਾਰ, ਹੈਂ, ਕੀ ਕਰੀ ਜਾਨੈਂ, ਦੱਸਾਂ ਤੈਨੂੰ, ਪੁੱਤ, ਵੇ, ਨੀ, ਚੱਲ. Loud, warm, and exaggerating",
  ta: "Spoken Tamil, never செந்தமிழ்: என்னடா, டேய், ஏன்டி, சும்மா, பாரு, போடா, இருக்கு, பண்ற, சொல்றேன், ல்ல",
  te: "Spoken Telugu, not a newsreader: ఏంట్రా, ఒరేయ్, అబ్బా, చూడు, కదా, రా, పోరా, చెప్తున్నా, అయ్యో",
};

export const dialectOf = (idea: string, track: Track) => DIALECTS.find((d) => d.track.includes(track) && d.match.test(idea)) ?? null;
/** `short` leaves out the list of favourite words. For a single line that list does harm: every Haryanvi reply had ghee in it. */
export function talk(idea: string, track: Track, short = false): string {
  const d = dialectOf(idea, track), how = d && (short ? d.how.replace(/\.? ?Words?: [^.]*/, "").replace(/ दुपारी [^.]*\. Rules for everything\./, "") : d.how);
  return d ? `${d.name}. In this dialect ${how}.\nIt sounds like this, and you must never reuse these words as a line: ${d.like}` : `${STREET[track]}.`;
}
