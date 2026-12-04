// Patient-friendly explanation of an AI result, in English or Hindi.
// Deterministic templates (no LLM), so the wording is predictable and reviewed once.

export const LANGS = { en: 'English', hi: 'हिन्दी' }

const FINDINGS = {
  Pneumonia: {
    en: { name: 'Pneumonia', what: 'an infection that inflames the air sacs of the lungs' },
    hi: { name: 'निमोनिया', what: 'फेफड़ों का संक्रमण, जिसमें हवा की थैलियों में सूजन या पानी भर जाता है' },
  },
  Effusion: {
    en: { name: 'Pleural effusion', what: 'extra fluid collected around the lungs' },
    hi: { name: 'प्लूरल इफ्यूज़न', what: 'फेफड़ों के चारों ओर अतिरिक्त पानी जमा होना' },
  },
  Atelectasis: {
    en: { name: 'Atelectasis', what: 'part of a lung is collapsed or not filling fully with air' },
    hi: { name: 'एटेलेक्टेसिस', what: 'फेफड़े का कोई हिस्सा सिकुड़ गया है या उसमें पूरी हवा नहीं भर रही' },
  },
}

export const T = {
  en: {
    title: 'What this means for you',
    likely: 'likely signs of',
    possible: 'possible signs of',
    slight: 'slight, uncertain signs of',
    none: 'The AI did not find clear signs of pneumonia, fluid around the lungs or lung collapse.',
    found: 'The AI found',
    chance: 'model score',
    priority: {
      CRITICAL: 'This needs urgent attention. Contact your doctor today.',
      HIGH: 'Your doctor should look at this soon.',
      MEDIUM: 'Your doctor will review this in the normal way.',
      LOW: 'Nothing urgent was flagged.',
    },
    lowConfidence: 'The AI was not very sure about this image, so its result is less reliable.',
    signed: (name) => `Dr. ${name} has reviewed and signed this report. Follow their advice below.`,
    pending: 'Your doctor has not signed this report yet. Their diagnosis is what counts.',
    notDiagnosis: 'This is a computer screening, not a diagnosis. Only your doctor can confirm what is wrong and decide on treatment.',
    emergency: 'If you have trouble breathing, chest pain, blue lips or a high fever, go to the nearest emergency department now.',
    // printable report headings
    report: 'Chest X-ray report',
    patient: 'Patient',
    issued: 'Issued',
    aiFindings: 'AI screening result',
    finding: 'Finding',
    score: 'Score',
    doctorReview: 'Doctor’s review',
    diagnosis: 'Diagnosis',
    notes: 'Notes',
    signedBy: 'Signed by',
    notSigned: 'Not signed yet',
    integrity: 'Integrity',
    scanToVerify: 'Scan to verify this report has not been altered',
    reportHash: 'Report hash',
    tx: 'Solana transaction',
    priorityLabel: 'Priority',
    confidence: 'Confidence',
  },
  hi: {
    title: 'इसका आपके लिए क्या मतलब है',
    likely: 'के स्पष्ट संकेत',
    possible: 'के संभावित संकेत',
    slight: 'के हल्के, अनिश्चित संकेत',
    none: 'AI को निमोनिया, फेफड़ों के आसपास पानी या फेफड़े के सिकुड़ने के स्पष्ट संकेत नहीं मिले।',
    found: 'AI को मिले',
    chance: 'मॉडल स्कोर',
    priority: {
      CRITICAL: 'इस पर तुरंत ध्यान देने की ज़रूरत है। आज ही अपने डॉक्टर से संपर्क करें।',
      HIGH: 'आपके डॉक्टर को इसे जल्दी देखना चाहिए।',
      MEDIUM: 'आपके डॉक्टर इसे सामान्य तरीके से देखेंगे।',
      LOW: 'कोई तुरंत चिंता वाली बात नहीं मिली।',
    },
    lowConfidence: 'AI इस तस्वीर को लेकर बहुत निश्चित नहीं था, इसलिए यह नतीजा कम भरोसेमंद है।',
    signed: (name) => `डॉ. ${name} ने यह रिपोर्ट देखकर उस पर हस्ताक्षर किए हैं। नीचे दी गई उनकी सलाह मानें।`,
    pending: 'आपके डॉक्टर ने अभी इस रिपोर्ट पर हस्ताक्षर नहीं किए हैं। अंतिम फैसला उन्हीं का होगा।',
    notDiagnosis: 'यह कंप्यूटर द्वारा की गई जाँच है, निदान (डायग्नोसिस) नहीं। बीमारी की पुष्टि और इलाज का फैसला केवल आपके डॉक्टर करेंगे।',
    emergency: 'अगर साँस लेने में तकलीफ, सीने में दर्द, होंठ नीले पड़ना या तेज़ बुखार हो, तो तुरंत नज़दीकी इमरजेंसी में जाएँ।',
    report: 'छाती का एक्स-रे रिपोर्ट',
    patient: 'मरीज़',
    issued: 'जारी',
    aiFindings: 'AI जाँच का नतीजा',
    finding: 'जाँच',
    score: 'स्कोर',
    doctorReview: 'डॉक्टर की समीक्षा',
    diagnosis: 'निदान',
    notes: 'टिप्पणी',
    signedBy: 'हस्ताक्षरकर्ता',
    notSigned: 'अभी हस्ताक्षर नहीं हुए',
    integrity: 'सत्यापन',
    scanToVerify: 'स्कैन करके जाँचें कि रिपोर्ट में कोई बदलाव नहीं हुआ है',
    reportHash: 'रिपोर्ट हैश',
    tx: 'सोलाना ट्रांज़ैक्शन',
    priorityLabel: 'प्राथमिकता',
    confidence: 'विश्वसनीयता',
  },
}

export const findingName = (label, lang = 'en') =>
  FINDINGS[label]?.[lang]?.name || (label === 'No Finding' ? (lang === 'hi' ? 'कोई समस्या नहीं' : 'No finding') : label)

function strength(p) {
  if (p >= 0.7) return 'likely'
  if (p >= 0.5) return 'possible'
  if (p >= 0.3) return 'slight'
  return null
}

/**
 * @param ai     result of readAi(report)
 * @param report the report (for sign-off info)
 * @returns {{ title, findings: {label, name, what, level, score}[], summary, lines: string[] }}
 */
export function explainReport(ai, report, lang = 'en') {
  const t = T[lang] || T.en
  const probs = ai?.probabilities || {}
  const findings = Object.keys(FINDINGS)
    .map((label) => ({ label, p: typeof probs[label] === 'number' ? probs[label] : 0 }))
    .filter(({ p }) => strength(p))
    .sort((a, b) => b.p - a.p)
    .map(({ label, p }) => ({
      label,
      name: FINDINGS[label][lang]?.name || label,
      what: FINDINGS[label][lang]?.what || '',
      level: strength(p),
      score: p,
    }))

  const sentence = (f) =>
    lang === 'hi'
      ? `${f.name} ${t[f.level]} (${f.what})।`
      : `${t[f.level][0].toUpperCase()}${t[f.level].slice(1)} ${f.name.toLowerCase()} — ${f.what}.`

  const lines = []
  if (findings.length === 0) lines.push(t.none)
  else findings.forEach((f) => lines.push(sentence(f)))

  const priority = String(ai?.priority || '').toUpperCase()
  if (t.priority[priority]) lines.push(t.priority[priority])
  if (ai?.uncertain || ai?.confidenceLevel === 'Low') lines.push(t.lowConfidence)
  lines.push(report?.signed && report?.signedByName ? t.signed(report.signedByName) : t.pending)

  return {
    title: t.title,
    findings,
    summary: lines[0],
    lines,
    notDiagnosis: t.notDiagnosis,
    emergency: ['HIGH', 'CRITICAL'].includes(priority) ? t.emergency : null,
  }
}
