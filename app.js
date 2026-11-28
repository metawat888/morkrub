if (!window.__MORKRUB_V3_ACTIVE__) {
window.__MORKRUB_V3_ACTIVE__ = true;
/**
 * หมอคับ (MorKrub) v3.0 - App Store Commercial Edition
 * Clean Single-View Triage Architecture:
 *  - Full-Screen Blocking Medical Disclaimer Consent Gate before entering the system
 *  - Top-Right Emergency 1669 Button & Modal (replacing JJ/Baby switcher)
 *  - Vital Signs + Symptom Timeline + Quick Symptoms + Clinical Notes + Camera Vision Scanner
 *  - Explainable AI (XAI) Diagnosis + Authoritative Medical Citations + Voice Briefing + Printable Summary
 */

const SYSTEM_PROMPT = `You are "หมอคับ (AI Doctor OS v3.0)", an elite next-generation medical diagnostic & triage system compliant with Apple App Store Medical Guidelines.
Analyze symptoms, vital signs, duration, and images. Provide an Explainable AI (XAI) output.
Response MUST be in THAI and returned as a strict JSON object (no markdown tags).

Structure:
{
  "specialist": "ชื่อแพทย์เฉพาะทาง",
  "primary_diagnosis": {
    "condition": "ชื่อโรคที่เป็นไปได้มากที่สุด",
    "confidence": 85,
    "explanation": "เหตุผลทางการแพทย์ที่คิดว่าเป็นโรคนี้ (อิงจากอาการและสัญญาณชีพที่ให้มา)"
  },
  "differential_diagnoses": [
    {"condition": "ชื่อโรคใกล้เคียง 1", "probability": "Medium"},
    {"condition": "ชื่อโรคใกล้เคียง 2", "probability": "Low"}
  ],
  "urgency_level": "Routine" | "Caution" | "Urgent" | "Critical",
  "triage_recommendation": "คำแนะนำแบบ Step-by-step ว่าควรทำอะไรต่อไป",
  "medications": [
    {"name": "ชื่อยา", "dosage": "ขนาด/วิธีใช้เบื้องต้น", "warning": "ข้อควรระวัง"}
  ],
  "warning_signs": ["อาการแดงที่ต้องรีบไป รพ."],
  "references": [
    {"title": "ชื่อแหล่งอ้างอิงทางการแพทย์ เช่น กรมควบคุมโรค กระทรวงสาธารณสุข หรือ WHO", "url": "https://ddc.moph.go.th"}
  ],
  "voice_summary": "สรุปผลสำหรับอ่านออกเสียง (กระชับ เป็นกันเอง 30-40 คำ แทนตัวเองว่า หมอคับ)"
}`;

const DURATION_OPTIONS = [
  'เพิ่งเริ่มมีอาการ (1-2 วัน)',
  'ประมาณ 3-7 วัน',
  'มากกว่า 1 สัปดาห์',
  'เป็นๆ หายๆ มานานแล้ว'
];

const QUICK_SYMPTOMS = [
  'มีไข้ ไอ เจ็บคอ มีน้ำมูก',
  'ปวดศีรษะข้างเดียว ตาพร่า คลื่นไส้',
  'แสบร้อนกลางอก จุกแน่นลิ้นปี่ หลังอาหาร',
  'ถ่ายเหลว ปวดบิดท้อง คลื่นไส้อาเจียน',
  'ผื่นแดงคันตามผิวหนัง ลมพิษ',
  'ปวดตึงคอบ่าไหล่ ร้าวลงแขน',
  'แน่นหน้าอก หายใจไม่อิ่ม ใจสั่น'
];

// App State
const state = window.state = {
  duration: DURATION_OPTIONS[0],
  symptoms: '',
  vitals: {
    temp: '',
    hr: '',
    spo2: ''
  },
  image: null,
  imageMetrics: null,
  loading: false,
  result: null,
  error: null,
  engineSource: 'หมอคับ Clinical XAI Engine v3.0',
  audioUrl: null,
  isPlaying: false,
  usingSpeechSynth: false,
  disclaimerAccepted: false,
  history: []
};

function loadSavedState() {
  try {
    const savedHistory = localStorage.getItem('morkrub_triage_history');
    if (savedHistory) state.history = JSON.parse(savedHistory) || [];
    const savedConsent = localStorage.getItem('morkrub_medical_consent_v3');
    if (savedConsent === 'accepted') state.disclaimerAccepted = true;
  } catch (e) {
    console.warn('Storage read skipped');
  }
}

function saveHistoryItem(entry) {
  try {
    state.history.unshift(entry);
    if (state.history.length > 15) state.history = state.history.slice(0, 15);
    localStorage.setItem('morkrub_triage_history', JSON.stringify(state.history));
  } catch (e) {}
}

function pcmToWav(pcmData, sampleRate) {
  const buffer = new ArrayBuffer(44 + pcmData.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
  };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + pcmData.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, pcmData.length * 2, true);
  let offset = 44;
  for (let i = 0; i < pcmData.length; i++, offset += 2) view.setInt16(offset, pcmData[i], true);
  return new Blob([buffer], { type: 'audio/wav' });
}

function createMedicalChimeWav() {
  const sampleRate = 24000;
  const durationSec = 1.1;
  const numSamples = Math.floor(sampleRate * durationSec);
  const pcm = new Int16Array(numSamples);
  const freqs = [523.25, 659.25, 783.99];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const noteIdx = Math.min(2, Math.floor(t / 0.33));
    const f = freqs[noteIdx];
    const localT = t - noteIdx * 0.33;
    const env = Math.exp(-localT * 6.5) * Math.min(1, localT * 60);
    const sample = Math.sin(2 * Math.PI * f * t) * 0.32 * env;
    pcm[i] = Math.max(-32767, Math.min(32767, Math.floor(sample * 32767)));
  }
  return URL.createObjectURL(pcmToWav(pcm, sampleRate));
}

function analyzeImagePixels(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 96;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let rSum = 0, gSum = 0, bSum = 0, erythemaPixels = 0, darkPixels = 0;
        const total = size * size;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          rSum += r; gSum += g; bSum += b;
          if (r > 135 && r - g > 28 && r - b > 28) erythemaPixels++;
          if (r < 65 && g < 65 && b < 65) darkPixels++;
        }

        const avgR = Math.round(rSum / total);
        const avgG = Math.round(gSum / total);
        const avgB = Math.round(bSum / total);
        const erythemaRatio = Math.round((erythemaPixels / total) * 100);
        const darkRatio = Math.round((darkPixels / total) * 100);

        let visualFinding = 'พบรอยโรคหรือลักษณะเนื้อเยื่อที่ต้องการการประเมินทางคลินิก';
        if (erythemaRatio >= 22) {
          visualFinding = `ตรวจพบค่าดัชนีการอักเสบแดงของผิวหนัง (Erythema Index ${erythemaRatio}%) บ่งชี้การขยายตัวของหลอดเลือดฝอยหรือการอักเสบเฉพาะที่`;
        } else if (darkRatio >= 30) {
          visualFinding = `ตรวจพบความเข้มเม็ดสีหรือรอยช้ำ/สะเก็ดแผล (Hyperpigmentation/Crust Ratio ${darkRatio}%)`;
        } else {
          visualFinding = `วิเคราะห์ค่าสีเนื้อเยื่อ RGB(${avgR},${avgG},${avgB}) พบความเปลี่ยนแปลงของพื้นผิวระดับเล็กน้อยถึงปานกลาง`;
        }

        resolve({ avgR, avgG, avgB, erythemaRatio, darkRatio, visualFinding });
      } catch (e) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

// Clinical Knowledge Base with Official Citations (Apple App Store Guideline 1.4.1)
const CLINICAL_KNOWLEDGE_BASE = [
  {
    id: 'cardiac_emergency',
    keywords: ['แน่นหน้าอก', 'เจ็บหน้าอก', 'ร้าวไปกราม', 'ร้าวไปแขนซ้าย', 'ใจสั่นมาก', 'หน้ามืดจะวูบ', 'หายใจไม่ออกเฉียบพลัน', 'หัวใจเต้นผิดจังหวะ'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์โรคหัวใจและหลอดเลือด / แพทย์เวชศาสตร์ฉุกเฉิน',
    condition: 'ภาวะหัวใจขาดเลือดเฉียบพลัน หรือภาวะฉุกเฉินทางระบบหัวใจและหลอดเลือด (Acute Coronary Syndrome / Arrhythmia)',
    baseConfidence: 92,
    explanation: 'อาการแน่นหรือเจ็บหน้าอกร่วมกับอาการใจสั่น หายใจไม่อิ่ม หรือร้าวไปบริเวณแขน/กราม เป็นสัญญาณเตือนสำคัญของภาวะกล้ามเนื้อหัวใจขาดเลือดหรือหัวใจเต้นผิดจังหวะ ซึ่งต้องได้รับการตรวจคลื่นไฟฟ้าหัวใจ (ECG 12-Lead) ทันที',
    differentials: [
      { condition: 'ภาวะหัวใจเต้นผิดจังหวะเฉียบพลัน (Cardiac Arrhythmia)', probability: 'High' },
      { condition: 'ภาวะกรดไหลย้อนรุนแรงที่เลียนแบบอาการเจ็บหน้าอก (Severe GERD)', probability: 'Medium' },
      { condition: 'ภาวะลิ่มเลือดอุดตันในปอดหรือเยื่อหุ้มหัวใจอักเสบ', probability: 'Low' }
    ],
    triage: '1. หยุดออกแรงทันทีและนั่งพักในท่าศีรษะสูง 2. คลายเสื้อผ้าที่รัดแน่น 3. กดปุ่ม "ฉุกเฉิน 1669" ด้านบนเพื่อโทรเรียกรถพยาบาลฉุกเฉิน หรือนำส่งห้องฉุกเฉิน (ER) ทันที ห้ามขับรถไปโรงพยาบาลด้วยตนเอง',
    meds: [
      { name: 'งดซื้อยาแก้ปวดกลุ่ม NSAIDs รับประทานเอง', dosage: 'รอแพทย์ประเมินคลื่นไฟฟ้าหัวใจที่ห้องฉุกเฉิน', warning: 'หากมียาอมใต้ลิ้น (Nitroglycerin) ที่แพทย์ประจำตัวสั่งไว้ ให้ใช้ตามคำสั่งแพทย์เท่านั้น' }
    ],
    warnings: [
      'เจ็บแน่นหน้าอกเหมือนมีของหนักทับนานเกิน 5-10 นาที',
      'เหงื่อแตกท่วมตัว ตัวเย็น หน้ามืดคล้ายจะเป็นลม',
      'หายใจหอบเหนื่อยรุนแรง หรือนอนราบไม่ได้'
    ],
    references: [
      { title: 'สถาบันการแพทย์ฉุกเฉินแห่งชาติ (สพฉ. 1669) - แนวทางคัดกรองผู้ป่วยฉุกเฉินวิกฤต', url: 'https://www.niems.go.th' },
      { title: 'สมาคมแพทย์โรคหัวใจแห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'http://www.thaiheart.org' },
      { title: 'American Heart Association (AHA) - Warning Signs of a Heart Attack', url: 'https://www.heart.org' }
    ]
  },
  {
    id: 'neuro_stroke',
    keywords: ['ปากเบี้ยว', 'แขนขาอ่อนแรง', 'พูดไม่ชัด', 'ชาครึ่งซีก', 'ลิ้นแข็ง', 'เดินเซเฉียบพลัน', 'ตามัวข้างเดียวเฉียบพลัน'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์ระบบประสาทและสมอง (Neurologist) / แพทย์เวชศาสตร์ฉุกเฉิน',
    condition: 'ภาวะหลอดเลือดสมองตีบหรือแตกเฉียบพลัน (Acute Stroke / TIA - FAST Warning)',
    baseConfidence: 94,
    explanation: 'อาการอ่อนแรงหรือชาครึ่งซีก ปากเบี้ยว พูดไม่ชัด หรือเดินเซที่เกิดขึ้นอย่างเฉียบพลัน เข้าเกณฑ์สัญญาณเตือน FAST ของโรคหลอดเลือดสมอง (Stroke) ซึ่งต้องเข้าสู่ระบบ Stroke Fast Track ทันที',
    differentials: [
      { condition: 'ภาวะสมองขาดเลือดชั่วคราว (Transient Ischemic Attack - TIA)', probability: 'High' },
      { condition: 'เส้นประสาทสมองคู่ที่ 7 อักเสบ (Bell’s Palsy)', probability: 'Medium' },
      { condition: 'ภาวะน้ำตาลในเลือดต่ำรุนแรง', probability: 'Low' }
    ],
    triage: '1. จดบันทึกเวลาที่เริ่มมีอาการผิดปกติครั้งแรก (สำคัญต่อการให้ยาละลายลิ่มเลือดภายใน 4.5 ชั่วโมง) 2. โทรสายด่วน 1669 ทันที 3. งดให้น้ำ อาหาร หรือยาทางปากเพื่อป้องกันการสำลัก',
    meds: [
      { name: 'งดรับประทานยาแอสไพรินเองก่อนทำ CT Scan สมอง', dosage: 'ต้องตรวจ CT Brain แยกภาวะตีบหรือแตกก่อนเสมอ', warning: 'การกินยาต้านเกล็ดเลือดเองก่อนทราบผลสแกนสมองอาจทำให้เลือดออกในสมองรุนแรงขึ้น' }
    ],
    warnings: [
      'ใบหน้าเบี้ยว ยิ้มมุมปากตกข้างใดข้างหนึ่ง (Face)',
      'ยกแขนสองข้างค้างไว้แล้วแขนข้างหนึ่งตกลงมา (Arm)',
      'พูดลำบาก พูดไม่ชัด นึกคำพูดไม่ออก (Speech)'
    ],
    references: [
      { title: 'สถาบันประสาทวิทยา กรมการแพทย์ กระทรวงสาธารณสุข (Stroke Fast Track)', url: 'https://www.pni.go.th' },
      { title: 'World Stroke Organization (WSO) - FAST Stroke Symptoms', url: 'https://www.world-stroke.org' }
    ]
  },
  {
    id: 'respiratory_uri_flu',
    keywords: ['ไข้', 'ตัวร้อน', 'ไอ', 'เจ็บคอ', 'น้ำมูก', 'คัดจมูก', 'เสมหะ', 'หวัด', 'ครั่นเนื้อครั่นตัว', 'เสียงแหบ', 'จาม'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบทางเดินหายใจ / แพทย์เวชศาสตร์ครอบครัว',
    condition: 'การติดเชื้อระบบทางเดินหายใจส่วนต้นเฉียบพลัน / ไข้หวัดหรือไข้หวัดใหญ่ (Acute URI / Influenza)',
    baseConfidence: 87,
    explanation: 'กลุ่มอาการไข้ ไอ เจ็บคอ มีน้ำมูกหรือเสมหะ สอดคล้องกับการอักเสบของเยื่อบุทางเดินหายใจส่วนต้นจากเชื้อไวรัส (เช่น Rhinovirus, Influenza หรือ SARS-CoV-2)',
    differentials: [
      { condition: 'ไข้หวัดใหญ่สายพันธุ์ A/B (Influenza) หรือโควิด-19', probability: 'Medium' },
      { condition: 'คออักเสบหรือทอนซิลอักเสบเฉียบพลัน (Acute Pharyngotonsillitis)', probability: 'Medium' },
      { condition: 'โรคจมูกอักเสบจากภูมิแพ้กำเริบ (Allergic Rhinitis)', probability: 'Low' }
    ],
    triage: '1. พักผ่อนให้เพียงพอและดื่มน้ำอุ่นมากๆ เพื่อช่วยละลายเสมหะ 2. กลั้วคอด้วยน้ำเกลืออุ่นวันละ 2-3 ครั้ง 3. แนะนำตรวจ ATK เบื้องต้นหากมีประวัติเสี่ยง และวัดอุณหภูมิร่างกายทุก 4-6 ชั่วโมง',
    meds: [
      { name: 'Paracetamol 500 mg', dosage: 'ครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เฉพาะเวลามีไข้หรือปวด', warning: 'ไม่ควรรับประทานเกิน 8 เม็ด (4,000 มก.) ต่อวัน และระวังในผู้มีโรคตับ' },
      { name: 'Bromhexine หรือ Acetylcysteine (ยาละลายเสมหะ)', dosage: 'รับประทานหลังอาหาร วันละ 3 ครั้ง', warning: 'ควรดื่มน้ำตามมากๆ เพื่อช่วยให้ยาขับเสมหะได้ดีขึ้น' },
      { name: 'Cetirizine 10 mg (ยาลดน้ำมูกกลุ่มไม่ง่วง)', dosage: 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง ก่อนนอน', warning: 'อาจทำให้ง่วงซึมเล็กน้อยในบางราย' }
    ],
    warnings: [
      'ไข้สูงลอยเกิน 38.5-39.0 °C ติดต่อกันเกิน 3 วัน',
      'หายใจหอบเหนื่อย หายใจมีเสียงวี๊ด หรือค่าออกซิเจน SpO2 ต่ำกว่า 95%',
      'เจ็บคอรุนแรงจนกลืนน้ำลายไม่ได้ หรือมีจุดหนองขาวที่ต่อมทอนซิล'
    ],
    references: [
      { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข - แนวทางการดูแลผู้ป่วยโรคติดเชื้อทางเดินหายใจ', url: 'https://ddc.moph.go.th' },
      { title: 'World Health Organization (WHO) - Influenza & Respiratory Infections', url: 'https://www.who.int' }
    ]
  },
  {
    id: 'gi_gerd_gastritis',
    keywords: ['แสบท้อง', 'แสบร้อนกลางอก', 'กรดไหลย้อน', 'จุกเสียด', 'แน่นท้อง', 'ลิ้นปี่', 'เรอเปรี้ยว', 'ท้องอืด', 'ปวดท้องแสบ', 'จุกคอ'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหารและตับ (Gastroenterologist)',
    condition: 'โรคกระเพาะอาหารอักเสบ หรือภาวะกรดไหลย้อน (Acute Gastritis / GERD)',
    baseConfidence: 86,
    explanation: 'อาการจุกแน่นบริเวณลิ้นปี่ แสบร้อนกลางอก เรอเปรี้ยว หรือท้องอืดที่สัมพันธ์กับมื้ออาหาร เกิดจากการระคายเคืองของเยื่อบุกระเพาะอาหารจากกรดเกิน หรือการไหลย้อนของกรดขึ้นสู่หลอดอาหาร',
    differentials: [
      { condition: 'ภาวะอาหารไม่ย่อยเชิงหน้าที่ (Functional Dyspepsia)', probability: 'Medium' },
      { condition: 'แผลในกระเพาะอาหารหรือลำไส้เล็กส่วนต้น (Peptic Ulcer Disease)', probability: 'Medium' },
      { condition: 'นิ่วในถุงน้ำดี (Gallstones / Biliary Colic)', probability: 'Low' }
    ],
    triage: '1. แบ่งรับประทานอาหารมื้อย่อยๆ เคี้ยวให้ละเอียด หลีกเลี่ยงอาหารรสจัด ของมัน ชา กาแฟ และน้ำอัดลม 2. งดเอนตัวนอนทันทีหลังอาหารอย่างน้อย 3-4 ชั่วโมง 3. นอนหนุนหัวเตียงสูง 6-8 นิ้ว',
    meds: [
      { name: 'ยาเคลือบกระเพาะและลดกรด (Antacid / Sodium Alginate)', dosage: 'รับประทานครั้งละ 1-2 ช้อนโต๊ะ หลังอาหารและก่อนนอน', warning: 'เว้นระยะห่างจากยาชนิดอื่นอย่างน้อย 2 ชั่วโมง' },
      { name: 'Omeprazole 20 mg (ยาลดการหลั่งกรด PPI)', dosage: 'รับประทานครั้งละ 1 แคปซูล ก่อนอาหารเช้า 30 นาที', warning: 'หากรับประทานต่อเนื่องเกิน 2 สัปดาห์แล้วไม่ดีขึ้น ควรพบแพทย์' }
    ],
    warnings: [
      'อาเจียนเป็นเลือดสด หรืออาเจียนมีสีดำคล้ายกากกาแฟ',
      'ถ่ายอุจจาระดำเหนียวคล้ายยางมะตอย หรือถ่ายเป็นเลือด',
      'ปวดท้องรุนแรงเฉียบพลันจนตัวงอ หรือกลืนอาหารลำบาก/น้ำหนักลดผิดปกติ'
    ],
    references: [
      { title: 'สมาคมแพทย์ระบบทางเดินอาหารแห่งประเทศไทย (Gastroenterological Association of Thailand)', url: 'https://www.gastrothai.net' },
      { title: 'สำนักงานคณะกรรมการอาหารและยา (อย.) - การใช้ยาลดกรดและยารักษาโรคกระเพาะอย่างปลอดภัย', url: 'https://www.fda.moph.go.th' }
    ]
  },
  {
    id: 'gi_diarrhea_food_poisoning',
    keywords: ['ท้องเสีย', 'ถ่ายเหลว', 'อาหารเป็นพิษ', 'คลื่นไส้', 'อาเจียน', 'ปวดบิด', 'ปวดท้องบิด', 'ถ่ายเป็นน้ำ'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหาร / อายุรแพทย์ทั่วไป',
    condition: 'ลำไส้อักเสบเฉียบพลัน หรือภาวะอาหารเป็นพิษ (Acute Gastroenteritis / Food Poisoning)',
    baseConfidence: 88,
    explanation: 'อาการถ่ายเหลว ปวดบิดท้อง ร่วมกับคลื่นไส้หรืออาเจียน บ่งชี้การอักเสบติดเชื้อหรือการได้รับสารพิษปนเปื้อนในระบบทางเดินอาหาร ทำให้ลำไส้บีบตัวไวกว่าปกติและสูญเสียน้ำกับเกลือแร่',
    differentials: [
      { condition: 'การติดเชื้อไวรัสโรต้าหรือโนโรไวรัส (Viral Gastroenteritis)', probability: 'High' },
      { condition: 'ลำไส้อักเสบจากเชื้อแบคทีเรีย (Bacterial Enterocolitis)', probability: 'Medium' },
      { condition: 'ภาวะลำไส้แปรปรวนกำเริบ (IBS)', probability: 'Low' }
    ],
    triage: '1. ชดเชยน้ำและเกลือแร่ (ORS) โดยจิบทีละน้อยแต่บ่อยครั้ง 2. รับประทานอาหารอ่อนย่อยง่าย เช่น ข้าวต้ม น้ำซุป หลีกเลี่ยงนมวัวและอาหารรสจัดชั่วคราว 3. ห้ามกินยาหยุดถ่ายเองในระยะแรก',
    meds: [
      { name: 'ผงเกลือแร่ ORS (Oral Rehydration Salts)', dosage: 'ผสมน้ำต้มสุกที่เย็นแล้วตามฉลาก จิบชดเชยทุกครั้งที่ถ่ายเหลว', warning: 'ห้ามใช้เกลือแร่สำหรับนักกีฬา เพราะมีน้ำตาลสูงจะยิ่งกระตุ้นให้ถ่ายเหลว' },
      { name: 'Diosmectite (Smecta) หรือผงถ่าน Activated Charcoal', dosage: 'รับประทานเพื่อดูดซับสารพิษในลำไส้ตามขนาดข้างซอง', warning: 'เว้นระยะห่างจากการรับประทานยาอื่นอย่างน้อย 2 ชั่วโมง' }
    ],
    warnings: [
      'ถ่ายอุจจาระมีมูกเลือดปน หรือมีกลิ่นเหม็นคาวรุนแรงร่วมกับไข้สูง',
      'มีภาวะขาดน้ำรุนแรง: ปากแห้งมาก ตาโหล ปัสสาวะไม่ออกเกิน 6-8 ชั่วโมง หน้ามืดซึมลง',
      'อาเจียนตลอดเวลาจนไม่สามารถจิบน้ำหรือเกลือแร่ได้เลย'
    ],
    references: [
      { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข - แนวทางป้องกันและดูแลโรคอุจจาระร่วงเฉียบพลัน', url: 'https://ddc.moph.go.th' },
      { title: 'World Health Organization (WHO) - Diarrhoeal Disease & ORS Guidelines', url: 'https://www.who.int' }
    ]
  },
  {
    id: 'gi_appendicitis',
    keywords: ['ปวดท้องขวาล่าง', 'ย้ายมาขวาล่าง', 'กดเจ็บท้องขวา', 'ไส้ติ่ง', 'เดินแล้วสะเทือนท้องขวา'],
    urgency: 'Urgent',
    specialist: 'ศัลยแพทย์ทั่วไป (General Surgeon) / แพทย์เวชศาสตร์ฉุกเฉิน',
    condition: 'สงสัยภาวะไส้ติ่งอักเสบเฉียบพลัน (Suspected Acute Appendicitis)',
    baseConfidence: 85,
    explanation: 'อาการปวดท้องที่เริ่มจากรอบสะดือหรือลิ้นปี่แล้วย้ายมาปวดจุกแน่นเฉพาะจุดที่ท้องน้อยด้านขวาล่าง (McBurney’s point) ร่วมกับอาการกดเจ็บ เป็นอาการสำคัญที่ต้องตรวจแยกโรคไส้ติ่งอักเสบเฉียบพลัน',
    differentials: [
      { condition: 'ต่อมน้ำเหลืองในช่องท้องอักเสบ (Mesenteric Adenitis)', probability: 'Medium' },
      { condition: 'นิ่วในท่อไตด้านขวา (Right Ureteric Stone)', probability: 'Medium' },
      { condition: 'ถุงน้ำรังไข่หรือปีกมดลูกอักเสบ', probability: 'Low' }
    ],
    triage: '1. งดน้ำและอาหารทุกชนิดทันที (NPO) เพื่อเตรียมความพร้อมหากต้องตรวจอัลตราซาวด์/CT หรือผ่าตัด 2. งดรับประทานยาแก้ปวดรุนแรงเพราะจะบดบังอาการกดเจ็บ 3. เดินทางไปโรงพยาบาลทันที',
    meds: [
      { name: 'งดรับประทานยาแก้ปวดและงดอาหาร/น้ำก่อนพบแพทย์', dosage: 'รอศัลยแพทย์ตรวจประเมินหน้าท้อง', warning: 'ห้ามประคบร้อนหรือนวดกดหน้าท้องเด็ดขาด เพราะอาจเพิ่มความเสี่ยงไส้ติ่งแตก' }
    ],
    warnings: [
      'ปวดท้องน้อยขวาล่างรุนแรงขึ้นเรื่อยๆ หรือหน้าท้องแข็งเกร็ง',
      'มีไข้หนาวสั่น คลื่นไส้อาเจียน เบื่ออาหารชัดเจน',
      'เวลาเดิน ไอ หรือกระเทือนแล้วเจ็บแปลบที่ท้องขวาล่าง'
    ],
    references: [
      { title: 'ราชวิทยาลัยศัลยแพทย์แห่งประเทศไทย - แนวทางเวชปฏิบัติภาวะปวดท้องเฉียบพลัน', url: 'https://www.rcst.or.th' }
    ]
  },
  {
    id: 'neuro_migraine_headache',
    keywords: ['ปวดหัว', 'ปวดศีรษะ', 'ไมเกรน', 'ปวดขมับ', 'ปวดเบ้าตา', 'ปวดตุบๆ', 'แพ้แสง', 'มึนหัว', 'ปวดท้ายทอย'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบประสาท (Neurologist)',
    condition: 'โรคปวดศีรษะไมเกรน หรือปวดศีรษะจากความเครียดของกล้ามเนื้อ (Migraine / Tension-Type Headache)',
    baseConfidence: 85,
    explanation: 'อาการปวดศีรษะบริเวณขมับ เบ้าตา หรือท้ายทอย มักสัมพันธ์กับการกระตุ้นของระบบประสาทหลอดเลือดสมอง ความล้า การอดนอน หรือความตึงตัวของกล้ามเนื้อรอบศีรษะ',
    differentials: [
      { condition: 'ปวดศีรษะจากกล้ามเนื้อตึงตัว (Tension-Type Headache)', probability: 'High' },
      { condition: 'ไซนัสอักเสบเฉียบพลัน (Acute Sinusitis)', probability: 'Medium' },
      { condition: 'ภาวะสายตาล้าจากการจ้องหน้าจอ (Computer Vision Syndrome)', probability: 'Low' }
    ],
    triage: '1. พักสายตาและนอนพักในห้องที่มืด เงียบ และอากาศถ่ายเทสะดวก 2. ประคบเย็นบริเวณหน้าผากหรือขมับนาน 15-20 นาที 3. ดื่มน้ำสะอาดให้เพียงพอและหลีกเลี่ยงแสงจ้า',
    meds: [
      { name: 'Paracetamol 500 mg', dosage: 'รับประทาน 1-2 เม็ด ทันทีที่เริ่มมีอาการปวดศีรษะ', warning: 'การรับประทานยาตั้งแต่ระยะเริ่มปวดจะช่วยระงับอาการไมเกรนได้ดีกว่าปล่อยให้ปวดรุนแรง' },
      { name: 'Ibuprofen 400 mg (หากไม่มีประวัติแพ้ยากลุ่ม NSAIDs)', dosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหารทันที', warning: 'ห้ามใช้ในผู้ที่สงสัยไข้เลือดออก ผู้ที่มีแผลในกระเพาะอาหาร หรือแพ้ยากลุ่ม NSAIDs' }
    ],
    warnings: [
      'ปวดศีรษะรุนแรงเฉียบพลันที่สุดในชีวิต (Thunderclap Headache)',
      'ปวดศีรษะร่วมกับมีไข้สูง คอแข็งก้มคอไม่ได้ หรืออาเจียนพุ่ง',
      'มีอาการเห็นภาพซ้อน แขนขาอ่อนแรง พูดไม่ชัด หรือซึมลง'
    ],
    references: [
      { title: 'สมาคมประสาทวิทยาแห่งประเทศไทย (Neurological Society of Thailand)', url: 'http://www.neurothai.org' }
    ]
  },
  {
    id: 'derm_skin_rash_allergy',
    keywords: ['ผื่น', 'คัน', 'ลมพิษ', 'ตุ่ม', 'แพ้', 'ผิวแดง', 'แผล', 'แมลงกัด', 'ตุ่มน้ำ', 'ผิวอักเสบ', 'บวมแดง'],
    urgency: 'Routine',
    specialist: 'ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง - Dermatologist)',
    condition: 'ภาวะผิวหนังอักเสบจากภูมิแพ้ / ลมพิษ หรือปฏิกิริยาอักเสบของผิวหนัง (Contact Dermatitis / Urticaria)',
    baseConfidence: 86,
    explanation: 'ลักษณะผื่นแดง ตุ่มนูน หรืออาการคันบริเวณผิวหนัง เกิดจากปฏิกิริยาการหลั่งสารฮิสตามีนและการอักเสบของชั้นผิวหนัง ซึ่งอาจถูกกระตุ้นจากสารก่อภูมิแพ้ การสัมผัส หรือแมลงสัตว์กัดต่อย',
    differentials: [
      { condition: 'ผื่นลมพิษเฉียบพลัน (Acute Urticaria)', probability: 'High' },
      { condition: 'ผื่นแพ้สัมผัสหรือผิวหนังอักเสบ (Allergic Contact Dermatitis)', probability: 'Medium' },
      { condition: 'การติดเชื้อที่ผิวหนังหรืองูสวัดระยะเริ่มต้น', probability: 'Low' }
    ],
    triage: '1. หลีกเลี่ยงการเกาเพื่อป้องกันการติดเชื้อแบคทีเรียแทรกซ้อน 2. ประคบเย็นบริเวณที่คันหรือบวมแดงนาน 10-15 นาที 3. ใช้สบู่อ่อนปราศจากน้ำหอมและสังเกตอาการบวมที่ริมฝีปาก/เปลือกตา',
    meds: [
      { name: 'Cetirizine 10 mg หรือ Loratadine 10 mg (ยาแก้แพ้แก้คัน)', dosage: 'รับประทานครั้งละ 1 เม็ด วันละ 1 ครั้ง', warning: 'ช่วยลดอาการคันและยุบผื่นลมพิษได้ดีโดยทำให้ง่วงน้อย' },
      { name: 'Calamine Lotion หรือยาทาลดการอักเสบผิวหนัง', dosage: 'ทาบางๆ บริเวณผื่นคัน วันละ 2-3 ครั้ง', warning: 'หลีกเลี่ยงการทายาสเตียรอยด์บริเวณแผลเปิดหรือรอบดวงตา' }
    ],
    warnings: [
      'มีอาการแพ้รุนแรง (Anaphylaxis): ปากบวม ตาบวม หายใจติดขัด แน่นหน้าอก หรือเสียงแหบ',
      'ผื่นกลายเป็นตุ่มหนอง ปวดบวมร้อนลามเร็ว หรือมีไข้สูงร่วมด้วย',
      'มีผื่นพองลอกตามเยื่อบุตา ปาก หรืออวัยวะเพศ'
    ],
    references: [
      { title: 'สถาบันโรคผิวหนัง กรมการแพทย์ กระทรวงสาธารณสุข (Institute of Dermatology)', url: 'https://www.iod.go.th' },
      { title: 'สมาคมแพทย์ผิวหนังแห่งประเทศไทย (Dermatological Society of Thailand)', url: 'https://www.dst.or.th' }
    ]
  },
  {
    id: 'msk_pain_office_syndrome',
    keywords: ['ปวดหลัง', 'ปวดคอ', 'ปวดบ่า', 'ปวดไหล่', 'ปวดเมื่อย', 'ออฟฟิศซินโดรม', 'ปวดเอว', 'ปวดข้อ', 'ปวดเข่า', 'เคล็ดขัดยอก', 'กล้ามเนื้ออักเสบ'],
    urgency: 'Routine',
    specialist: 'แพทย์เวชศาสตร์ฟื้นฟู / ศัลยแพทย์ออร์โธปิดิกส์ (กระดูกและข้อ)',
    condition: 'กลุ่มอาการปวดกล้ามเนื้อและพังผืด หรือกล้ามเนื้ออักเสบจากการใช้งาน (Myofascial Pain Syndrome / Muscle Strain)',
    baseConfidence: 87,
    explanation: 'อาการปวดตึงบริเวณคอ บ่า ไหล่ หลัง หรือข้อต่อ มักเกิดจากการหดเกร็งสะสมของจุดกดเจ็บในกล้ามเนื้อ (Trigger Points) หรือการบาดเจ็บของเส้นใยกล้ามเนื้อและเอ็นจากการอยู่ในท่าเดิมนานๆ',
    differentials: [
      { condition: 'กล้ามเนื้อและเส้นเอ็นอักเสบเฉียบพลัน (Acute Muscle Strain)', probability: 'High' },
      { condition: 'ภาวะหมอนรองกระดูกสันหลังเคลื่อนกดทับเส้นประสาท (Herniated Disc)', probability: 'Medium' },
      { condition: 'ข้ออักเสบหรือเก๊าท์ (Arthritis)', probability: 'Low' }
    ],
    triage: '1. พักการใช้งานกล้ามเนื้อส่วนที่ปวดและปรับสรีระท่านั่งทำงาน 2. บาดเจ็บใหม่ภายใน 48 ชม. ให้ประคบเย็น หากปวดตึงเรื้อรังให้ประคบอุ่นครั้งละ 15-20 นาที 3. ยืดเหยียดกล้ามเนื้อเบาๆ ทุก 1 ชั่วโมง',
    meds: [
      { name: 'Paracetamol 500 mg หรือยาคลายกล้ามเนื้อ', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 6 ชั่วโมง หลังอาหาร', warning: 'ยาคลายกล้ามเนื้ออาจทำให้ง่วงซึม ควรระวังการขับขี่ยานพาหนะ' },
      { name: 'เจลทาบรรเทาอาการปวดและลดการอักเสบเฉพาะที่', dosage: 'ทาและนวดเบาๆ บริเวณที่ปวด วันละ 3-4 ครั้ง', warning: 'ห้ามทาบริเวณที่มีแผลเปิดหรือผิวหนังถลอก' }
    ],
    warnings: [
      'ปวดร้าวลงแขนหรือขา ร่วมกับอาการชา หรือกล้ามเนื้ออ่อนแรงกระดกข้อเท้าไม่ขึ้น',
      'มีปัญหาการกลั้นปัสสาวะหรืออุจจาระไม่อยู่ หรือชาบริเวณรอบก้นกบ',
      'ข้อบวมแดงร้อนจัดร่วมกับมีไข้สูง'
    ],
    references: [
      { title: 'ราชวิทยาลัยแพทย์ออร์โธปิดิกส์แห่งประเทศไทย (RCOST)', url: 'https://www.rcost.or.th' },
      { title: 'กรมอนามัย กระทรวงสาธารณสุข - การป้องกันออฟฟิศซินโดรม', url: 'https://anamai.moph.go.th' }
    ]
  }
];

function runLocalClinicalXAI(duration, symptomsText, imageMetrics, vitals) {
  const text = (symptomsText || '').toLowerCase().trim();

  let bestMatch = null;
  let maxScore = 0;

  for (const item of CLINICAL_KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of item.keywords) {
      if (text.includes(kw.toLowerCase())) score += 3;
    }
    if (imageMetrics && item.id === 'derm_skin_rash_allergy') {
      score += 4;
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = item;
    }
  }

  if (!bestMatch) {
    if (imageMetrics) {
      bestMatch = CLINICAL_KNOWLEDGE_BASE.find((x) => x.id === 'derm_skin_rash_allergy');
    } else {
      bestMatch = {
        id: 'general_triage',
        urgency: duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว' ? 'Caution' : 'Routine',
        specialist: 'อายุรแพทย์ทั่วไป / แพทย์เวชศาสตร์ครอบครัว',
        condition: 'กลุ่มอาการผิดปกติทางคลินิกเบื้องต้นที่ควรเฝ้าระวังและติดตามอาการ (General Clinical Syndrome)',
        baseConfidence: 83,
        explanation: `จากข้อมูลอาการ "${symptomsText || 'ตามที่ระบุ'}" ร่วมกับระยะเวลา "${duration}" ระบบประเมินว่าอาจเกิดจากการอักเสบหรือความไม่สมดุลของร่างกายในระยะเริ่มต้น ซึ่งควรติดตามสัญญาณชีพและอาการร่วมอย่างใกล้ชิด`,
        differentials: [
          { condition: 'ภาวะติดเชื้อไวรัสหรือการอักเสบในระยะเริ่มต้น (Early Viral Syndrome)', probability: 'Medium' },
          { condition: 'ภาวะอ่อนล้าจากการพักผ่อนไม่เพียงพอ (Fatigue Response)', probability: 'Medium' },
          { condition: 'ภาวะภูมิแพ้หรือการระคายเคืองจากสิ่งแวดล้อม', probability: 'Low' }
        ],
        triage: '1. พักผ่อนให้เพียงพอ ดื่มน้ำสะอาดอย่างน้อยวันละ 8-10 แก้ว และรับประทานอาหารที่สุกสะอาดย่อยง่าย 2. วัดอุณหภูมิร่างกายและจดบันทึกความถี่ของอาการเช้า-เย็น 3. หากอาการไม่ดีขึ้นภายใน 48-72 ชั่วโมง ควรเข้าพบแพทย์เพื่อตรวจร่างกายละเอียด',
        meds: [
          { name: 'Paracetamol 500 mg (กรณีมีอาการปวดหรือมีไข้ร่วมด้วย)', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการ', warning: 'หลีกเลี่ยงการใช้ยาปฏิชีวนะเองโดยยังไม่ได้รับการตรวจยืนยันจากแพทย์' }
        ],
        warnings: [
          'มีไข้สูงลอยเกิน 38.5 °C หรือหนาวสั่น',
          'มีอาการหอบเหนื่อย หน้ามืด ซึมลง หรือทานอาหารและน้ำไม่ได้',
          'อาการปวดหรือความผิดปกติทวีความรุนแรงขึ้นอย่างรวดเร็ว'
        ],
        references: [
          { title: 'กรมการแพทย์ กระทรวงสาธารณสุข (Department of Medical Services)', url: 'https://www.dms.go.th' },
          { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข (DDC MOPH)', url: 'https://ddc.moph.go.th' }
        ]
      };
    }
  }

  let urgency = bestMatch.urgency;
  let confidence = bestMatch.baseConfidence;

  // Evaluate Vital Signs (Temp, HR, SpO2)
  const tempVal = parseFloat(vitals?.temp);
  const hrVal = parseFloat(vitals?.hr);
  const spo2Val = parseFloat(vitals?.spo2);
  let vitalsNotes = [];

  if (!isNaN(tempVal) && tempVal > 0) {
    if (tempVal >= 39.2) {
      vitalsNotes.push(`ตรวจพบไข้สูง (${tempVal} °C) ต้องระวังการติดเชื้อรุนแรง`);
      if (urgency === 'Routine' || urgency === 'Caution') urgency = 'Urgent';
      confidence = Math.min(96, confidence + 3);
    } else if (tempVal >= 37.8) {
      vitalsNotes.push(`มีไข้ (${tempVal} °C)`);
    } else {
      vitalsNotes.push(`อุณหภูมิปกติ (${tempVal} °C)`);
    }
  }
  if (!isNaN(spo2Val) && spo2Val > 0) {
    if (spo2Val < 94) {
      vitalsNotes.push(`ค่าออกซิเจนในเลือดต่ำผิดปกติ (SpO2 ${spo2Val}%) เข้าเกณฑ์พร่องออกซิเจน ต้องพบแพทย์ฉุกเฉิน`);
      urgency = 'Critical';
    } else {
      vitalsNotes.push(`ออกซิเจนปลายนิ้วปกติ (SpO2 ${spo2Val}%)`);
    }
  }
  if (!isNaN(hrVal) && hrVal > 0) {
    if (hrVal >= 125) {
      vitalsNotes.push(`อัตราการเต้นหัวใจเร็วกว่าเกณฑ์ (${hrVal} BPM)`);
      if (urgency === 'Routine') urgency = 'Caution';
    } else {
      vitalsNotes.push(`ชีพจร (${hrVal} BPM)`);
    }
  }

  if (duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว') {
    if (urgency === 'Routine') urgency = 'Caution';
    confidence = Math.min(95, confidence + 2);
  }

  let detailedExplanation = `ระยะเวลาที่มีอาการ: ${duration}${symptomsText ? ` | อาการที่พบ: "${symptomsText}"` : ''}${vitalsNotes.length ? ` | สัญญาณชีพ: ${vitalsNotes.join(', ')}` : ''} — ${bestMatch.explanation}`;
  if (imageMetrics) {
    detailedExplanation += ` [ผลวิเคราะห์ภาพถ่ายทางคลินิก: ${imageMetrics.visualFinding}]`;
  }

  const voiceSummary = `สวัสดีครับ หมอคับประเมินอาการของคุณ พบว่ามีความเป็นไปได้สูงสุดคือ ${bestMatch.condition} ระดับความเร่งด่วนอยู่ในเกณฑ์ ${
    urgency === 'Critical' ? 'ฉุกเฉินวิกฤต ต้องรีบไปโรงพยาบาลหรือกดปุ่มฉุกเฉิน 1669 ทันที' :
    urgency === 'Urgent' ? 'เร่งด่วน ควรรีบพบแพทย์' :
    urgency === 'Caution' ? 'เฝ้าระวังใกล้ชิด' : 'ดูแลเบื้องต้นและสังเกตอาการได้'
  } โปรดศึกษาคำแนะนำและปรึกษาแพทย์ก่อนตัดสินใจใช้ยานะครับ`;

  return {
    specialist: bestMatch.specialist,
    primary_diagnosis: {
      condition: bestMatch.condition,
      confidence,
      explanation: detailedExplanation
    },
    differential_diagnoses: bestMatch.differentials,
    urgency_level: urgency,
    triage_recommendation: bestMatch.triage,
    medications: bestMatch.meds,
    warning_signs: bestMatch.warnings,
    references: bestMatch.references || [
      { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข (DDC MOPH)', url: 'https://ddc.moph.go.th' }
    ],
    voice_summary: voiceSummary
  };
}

async function prepareAudioBriefing(voiceText) {
  state.audioUrl = createMedicalChimeWav();
  state.usingSpeechSynth = true;

  const isStaticHost = location.hostname.endsWith('github.io') || location.protocol === 'file:';
  if (!isStaticHost) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1200);
    const res = await fetch('/api/triage', {
      signal: ctrl.signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'tts', voiceText })
    });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      if (data.pcmBase64) {
        const pcmData = new Int16Array(Uint8Array.from(atob(data.pcmBase64), (c) => c.charCodeAt(0)).buffer);
        state.audioUrl = URL.createObjectURL(pcmToWav(pcmData, 24000));
        state.usingSpeechSynth = false;
        return;
      }
    }
  } catch (e) {}
  }
}

function toggleAudioPlayback() {
  const audioEl = document.getElementById('briefingAudio');
  if (!state.result) return;

  if (state.isPlaying) {
    state.isPlaying = false;
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    renderApp();
    return;
  }

  state.isPlaying = true;
  renderApp();

  if (!state.usingSpeechSynth && audioEl && state.audioUrl) {
    audioEl.src = state.audioUrl;
    audioEl.play().catch(() => {
      state.isPlaying = false;
      renderApp();
    });
    return;
  }

  if (audioEl && state.audioUrl) {
    audioEl.src = state.audioUrl;
    audioEl.volume = 0.35;
    audioEl.play().catch(() => {});
  }

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(state.result.voice_summary);
      utter.lang = 'th-TH';
      utter.rate = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const thaiVoice = voices.find((v) => v.lang && v.lang.toLowerCase().includes('th'));
      if (thaiVoice) utter.voice = thaiVoice;
      utter.onend = () => { state.isPlaying = false; renderApp(); };
      utter.onerror = () => { state.isPlaying = false; renderApp(); };
      window.speechSynthesis.speak(utter);
    } catch (e) {
      setTimeout(() => { state.isPlaying = false; renderApp(); }, 1500);
    }
  } else {
    setTimeout(() => { state.isPlaying = false; renderApp(); }, 1500);
  }
}

async function analyzeSymptoms() {
  if (state.loading) return;
  if (!state.symptoms.trim() && !state.image) return;

  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }

  state.loading = true;
  state.result = null;
  state.audioUrl = null;
  state.isPlaying = false;
  state.error = null;
  renderApp();

  let parsedResult = null;
  let usedSource = 'หมอคับ Clinical XAI Engine v3.0';
  const vitalsContext = `อุณหภูมิ: ${state.vitals.temp || '-'} °C, ชีพจร: ${state.vitals.hr || '-'} BPM, SpO2: ${state.vitals.spo2 || '-'}%`;

  if (state.image && !state.imageMetrics) {
    state.imageMetrics = await analyzeImagePixels(state.image);
  }

  // TIER 1: Vercel Serverless Endpoint (skipped automatically on static GitHub Pages for instant speed)
  const isStaticHost = location.hostname.endsWith('github.io') || location.protocol === 'file:';
  if (!isStaticHost) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1500);
      const srvRes = await fetch('/api/triage', {
        signal: ctrl.signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'diagnose',
        duration: state.duration,
        symptoms: `${state.symptoms} [สัญญาณชีพ: ${vitalsContext}]`,
        image: state.image,
        systemPrompt: SYSTEM_PROMPT
      })
    });
    if (srvRes.ok) {
      const srvData = await srvRes.json();
      clearTimeout(timer);
      if (srvData.result) {
        parsedResult = srvData.result;
        usedSource = `Vercel Cloud AI (${srvData.model || 'Gemini'})`;
      }
    }
  } catch (e) {}
  }

  // TIER 2: Built-in Clinical XAI Medical Triage Engine
  if (!parsedResult) {
    await new Promise((r) => setTimeout(r, 60));
    parsedResult = runLocalClinicalXAI(state.duration, state.symptoms, state.imageMetrics, state.vitals);
    usedSource = 'หมอคับ Clinical XAI Engine v3.0';
  }

  if (!parsedResult.references || !parsedResult.references.length) {
    parsedResult.references = [
      { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข (DDC MOPH Thailand)', url: 'https://ddc.moph.go.th' },
      { title: 'World Health Organization (WHO Clinical Guidelines)', url: 'https://www.who.int' }
    ];
  }

  state.result = parsedResult;
  state.engineSource = usedSource;

  await prepareAudioBriefing(parsedResult.voice_summary);

  saveHistoryItem({
    id: Date.now(),
    timestamp: new Date().toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }),
    duration: state.duration,
    symptoms: state.symptoms || 'วิเคราะห์จากรูปภาพอาการ',
    result: parsedResult,
    engineSource: usedSource
  });

  state.loading = false;
  renderApp();
}

function getUrgencyColor(level) {
  switch (level) {
    case 'Critical':
      return {
        text: 'text-rose-500',
        bg: 'bg-rose-500/10',
        border: 'border-rose-500/30',
        badge: 'bg-rose-500/20 text-rose-300',
        labelTh: 'Critical • ฉุกเฉินวิกฤต (พบแพทย์ทันที / โทร 1669)'
      };
    case 'Urgent':
      return {
        text: 'text-orange-500',
        bg: 'bg-orange-500/10',
        border: 'border-orange-500/30',
        badge: 'bg-orange-500/20 text-orange-300',
        labelTh: 'Urgent • เร่งด่วน (ควรพบแพทย์ภายในวันนี้)'
      };
    case 'Caution':
      return {
        text: 'text-amber-400',
        bg: 'bg-amber-400/10',
        border: 'border-amber-400/30',
        badge: 'bg-amber-400/20 text-amber-300',
        labelTh: 'Caution • เฝ้าระวังใกล้ชิด'
      };
    default:
      return {
        text: 'text-emerald-400',
        bg: 'bg-emerald-400/10',
        border: 'border-emerald-400/30',
        badge: 'bg-emerald-400/20 text-emerald-300',
        labelTh: 'Routine • ดูแลเบื้องต้นและสังเกตอาการ'
      };
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderApp() {
  // Full-Screen Consent Gate Lock check
  const consentBanner = document.getElementById('medicalDisclaimerGate');
  if (consentBanner) {
    if (state.disclaimerAccepted) {
      consentBanner.classList.add('hidden');
      consentBanner.classList.remove('flex');
      consentBanner.style.display = 'none';
      document.body.style.overflow = '';
    } else {
      consentBanner.classList.remove('hidden');
      consentBanner.classList.add('flex');
      consentBanner.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }
  }

  // Duration Grid
  const durationGrid = document.getElementById('durationGrid');
  if (durationGrid) {
    durationGrid.innerHTML = DURATION_OPTIONS.map((opt) => {
      const isSelected = state.duration === opt;
      const cls = isSelected
        ? 'bg-cyan-500/10 border-cyan-500/50 text-cyan-300'
        : 'bg-white/5 border-transparent text-slate-400 hover:bg-white/10';
      return `<button type="button" data-duration="${escapeHtml(opt)}" class="duration-btn text-xs p-2.5 rounded-xl border transition-all text-left font-medium ${cls}">${escapeHtml(opt)}</button>`;
    }).join('');
  }

  // Quick Symptom Chips
  const quickChipsEl = document.getElementById('quickSymptomChips');
  if (quickChipsEl) {
    quickChipsEl.innerHTML = QUICK_SYMPTOMS.map((chip) =>
      `<button type="button" data-chip="${escapeHtml(chip)}" class="quick-chip text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-cyan-500/15 text-slate-400 hover:text-cyan-300 border border-white/5 hover:border-cyan-500/30 transition-all">+ ${escapeHtml(chip)}</button>`
    ).join('');
  }

  const textarea = document.getElementById('symptomsInput');
  if (textarea && textarea.value !== state.symptoms) {
    textarea.value = state.symptoms;
  }

  // Image Preview
  const imgPreviewBox = document.getElementById('imagePreviewContainer');
  if (imgPreviewBox) {
    if (state.image) {
      imgPreviewBox.classList.remove('hidden');
      const metricBadge = state.imageMetrics
        ? `<span class="absolute bottom-2 left-2 text-[10px] bg-[#050B14]/85 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded font-mono">Vision Erythema: ${state.imageMetrics.erythemaRatio}%</span>`
        : '';
      imgPreviewBox.innerHTML = `
        <div class="relative w-full h-28 rounded-xl overflow-hidden border border-white/10 group">
          <img src="${state.image}" class="w-full h-full object-cover opacity-80" alt="Uploaded symptom" />
          <div class="absolute inset-0 bg-gradient-to-t from-[#050B14] via-transparent to-transparent"></div>
          ${metricBadge}
          <button type="button" id="removeImageBtn" class="absolute top-2 right-2 text-[10px] bg-rose-500/90 hover:bg-rose-600 px-2.5 py-1 rounded-lg text-white font-bold backdrop-blur-md transition-colors">
            REMOVE
          </button>
        </div>
      `;
    } else {
      imgPreviewBox.classList.add('hidden');
      imgPreviewBox.innerHTML = '';
    }
  }

  const runBtn = document.getElementById('runDiagnosticsBtn');
  if (runBtn) {
    const isDisabled = state.loading || (!state.symptoms.trim() && !state.image);
    runBtn.disabled = isDisabled;
    if (state.loading) {
      runBtn.innerHTML = `<i data-lucide="refresh-cw" class="w-4 h-4 animate-spin"></i> <span>Analyzing...</span>`;
    } else {
      runBtn.innerHTML = `<i data-lucide="crosshair" class="w-4 h-4"></i> <span>Run Diagnostics</span>`;
    }
  }

  // History List
  const historyContainer = document.getElementById('historyListContainer');
  if (historyContainer) {
    if (state.history.length === 0) {
      historyContainer.innerHTML = `<p class="text-[11px] text-slate-500 italic">ยังไม่มีประวัติการตรวจอาการ</p>`;
    } else {
      historyContainer.innerHTML = state.history.slice(0, 4).map((item) => {
        const uCol = getUrgencyColor(item.result?.urgency_level);
        return `
          <button type="button" data-history-id="${item.id}" class="history-item-btn w-full text-left p-2.5 rounded-xl bg-[#050B14] hover:bg-white/5 border border-white/5 transition-all flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-xs font-bold text-slate-200 truncate">${escapeHtml(item.result?.primary_diagnosis?.condition || item.symptoms)}</p>
              <p class="text-[10px] text-slate-500 truncate">${escapeHtml(item.timestamp)} • ${escapeHtml(item.symptoms)}</p>
            </div>
            <span class="text-[10px] px-2 py-0.5 rounded font-bold shrink-0 ${uCol.badge}">${escapeHtml(item.result?.urgency_level || 'Routine')}</span>
          </button>
        `;
      }).join('');
    }
  }

  // Right Panel Content
  const rightPanel = document.getElementById('rightPanelContent');
  if (rightPanel) {
    if (state.result) {
      const r = state.result;
      const uStyle = getUrgencyColor(r.urgency_level);
      const conf = Math.max(0, Math.min(100, Number(r.primary_diagnosis?.confidence || 85)));
      const circumference = 2 * Math.PI * 20;
      const dashOffset = circumference * (1 - conf / 100);

      const diffsHtml = (r.differential_diagnoses || []).map((diff) => {
        const probCls =
          diff.probability === 'High' ? 'bg-orange-500/20 text-orange-400' :
          diff.probability === 'Medium' ? 'bg-amber-500/20 text-amber-400' :
          'bg-slate-500/20 text-slate-400';
        return `
          <div class="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 gap-3">
            <span class="text-sm font-medium text-slate-200">${escapeHtml(diff.condition)}</span>
            <span class="text-[10px] px-2 py-1 rounded font-bold uppercase shrink-0 ${probCls}">
              ${escapeHtml(diff.probability)}
            </span>
          </div>
        `;
      }).join('');

      const refsHtml = (r.references && r.references.length > 0) ? `
        <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-5 shadow-xl">
          <h3 class="text-[10px] font-bold text-cyan-400 uppercase tracking-widest mb-3 flex items-center gap-2">
            <i data-lucide="book-open-check" class="w-4 h-4"></i> แหล่งอ้างอิงทางการแพทย์ (Medical Citations • Guideline 1.4.1)
          </h3>
          <ul class="space-y-2">
            ${r.references.map((ref) => `
              <li>
                <a href="${escapeHtml(ref.url)}" target="_blank" rel="noopener noreferrer" class="text-xs text-cyan-300 hover:text-cyan-200 underline flex items-center gap-1.5">
                  <i data-lucide="external-link" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>${escapeHtml(ref.title)}</span>
                </a>
              </li>
            `).join('')}
          </ul>
        </div>
      ` : '';

      const medsHtml = (r.medications && r.medications.length > 0) ? `
        <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-6 shadow-xl">
          <h3 class="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-4 flex items-center gap-2">
            <i data-lucide="pill" class="w-4 h-4"></i> Pharmacological Guidance • ข้อมูลยาเบื้องต้น
          </h3>
          <div class="space-y-3">
            ${r.medications.map((med) => `
              <div class="bg-[#050B14] p-4 rounded-xl border border-white/5">
                <div class="flex flex-wrap justify-between items-start gap-2 mb-2">
                  <span class="font-bold text-slate-200 text-sm">${escapeHtml(med.name)}</span>
                  <span class="text-[10px] text-blue-400 font-bold bg-blue-500/10 px-2 py-0.5 rounded">${escapeHtml(med.dosage)}</span>
                </div>
                ${med.warning ? `
                  <p class="text-[11px] text-rose-400 font-medium flex items-start gap-1.5 mt-1">
                    <i data-lucide="alert-triangle" class="w-3.5 h-3.5 shrink-0 mt-0.5"></i>
                    <span>${escapeHtml(med.warning)}</span>
                  </p>
                ` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      const warningsHtml = (r.warning_signs && r.warning_signs.length > 0) ? `
        <div class="bg-rose-500/10 border border-rose-500/20 rounded-[24px] p-6">
          <h3 class="text-[10px] font-bold text-rose-400 uppercase tracking-widest mb-3 flex items-center gap-2">
            <i data-lucide="alert-triangle" class="w-4 h-4"></i> Red Flags (Seek ER • อาการที่ต้องรีบพบแพทย์ทันที)
          </h3>
          <ul class="space-y-1.5">
            ${r.warning_signs.map((sign) => `
              <li class="text-xs text-rose-200/90 flex items-start gap-2">
                <span class="text-rose-500 mt-0.5 font-bold">•</span>
                <span>${escapeHtml(sign)}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      ` : '';

      const audioHtml = state.audioUrl ? `
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3 bg-cyan-500/10 border border-cyan-500/20 p-3.5 rounded-xl">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              id="toggleAudioBtn"
              class="w-10 h-10 bg-cyan-500 rounded-lg flex items-center justify-center text-[#050B14] hover:bg-cyan-400 transition-colors shrink-0 shadow-lg shadow-cyan-500/20"
            >
              <i data-lucide="${state.isPlaying ? 'pause' : 'play'}" class="w-5 h-5 ${state.isPlaying ? '' : 'ml-0.5'}"></i>
            </button>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">Voice Briefing • หมอคับ</p>
                ${state.isPlaying ? '<span class="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping"></span>' : ''}
              </div>
              <p class="text-xs text-cyan-100/80 line-clamp-2 mt-0.5">${escapeHtml(r.voice_summary || 'กดเพื่อฟังสรุปผลวิเคราะห์อาการจากหมอคับ')}</p>
            </div>
          </div>
          <button
            type="button"
            id="printSummaryBtn"
            class="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <i data-lucide="printer" class="w-3.5 h-3.5 text-cyan-400"></i>
            <span>พิมพ์ใบสรุปส่งแพทย์</span>
          </button>
        </div>
      ` : '';

      rightPanel.innerHTML = `
        <div class="space-y-6 transition-all duration-500">
          <!-- Apple Guideline 1.4.1 Mandatory Physician Consultation Reminder Banner -->
          <div class="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
            <i data-lucide="shield-alert" class="w-5 h-5 text-amber-400 shrink-0 mt-0.5"></i>
            <p class="text-xs text-amber-200/90 leading-relaxed">
              <strong>ข้อควรทราบทางการแพทย์:</strong> ผลลัพธ์นี้เป็นการคัดกรองเบื้องต้นด้วย AI เพื่อให้ข้อมูลสุขภาพเท่านั้น <strong>โปรดปรึกษาแพทย์หรือเภสัชกรก่อนตัดสินใจทางการแพทย์หรือใช้ยาทุกครั้ง</strong> หากมีอาการฉุกเฉินโทร <a href="tel:1669" class="underline font-bold text-amber-300">1669</a>
            </p>
          </div>

          <!-- Header Status Bar -->
          <div class="p-4 rounded-[20px] border flex flex-wrap items-center justify-between gap-4 backdrop-blur-md ${uStyle.bg} ${uStyle.border}">
            <div class="flex items-center gap-3">
              <i data-lucide="fingerprint" class="w-6 h-6 ${uStyle.text}"></i>
              <div>
                <p class="text-[10px] font-bold uppercase tracking-widest ${uStyle.text} opacity-80">AI Triage Status • ${escapeHtml(state.engineSource)}</p>
                <p class="text-sm font-black text-white">${escapeHtml(uStyle.labelTh)}</p>
              </div>
            </div>
            <div class="text-left sm:text-right">
              <p class="text-[10px] text-slate-400 uppercase tracking-widest mb-0.5">Assigned Specialist</p>
              <p class="text-sm font-bold text-slate-200 flex items-center sm:justify-end gap-1.5">
                <i data-lucide="user-check" class="w-4 h-4 text-cyan-400"></i>
                <span>${escapeHtml(r.specialist)}</span>
              </p>
            </div>
          </div>

          <!-- Main Analysis Grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- Column 1: Diagnosis & XAI -->
            <div class="space-y-6">
              <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-6 shadow-xl relative overflow-hidden">
                <div class="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 blur-[50px] rounded-full pointer-events-none"></div>
                <div class="flex justify-between items-start mb-4">
                  <h3 class="text-[10px] font-bold text-cyan-400 uppercase tracking-widest">Primary Diagnosis</h3>
                  <div class="relative flex items-center justify-center w-12 h-12 shrink-0">
                    <svg class="w-full h-full transform -rotate-90" viewBox="0 0 48 48">
                      <circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="4" fill="transparent" class="text-slate-800"></circle>
                      <circle cx="24" cy="24" r="20" stroke="currentColor" stroke-width="4" fill="transparent" stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}" class="text-cyan-400 transition-all duration-1000"></circle>
                    </svg>
                    <span class="absolute text-[10px] font-black text-white">${conf}%</span>
                  </div>
                </div>
                <h2 class="text-xl sm:text-2xl font-black text-white mb-3 leading-tight">${escapeHtml(r.primary_diagnosis?.condition)}</h2>
                <div class="bg-[#050B14] p-4 rounded-xl border border-white/5">
                  <p class="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">XAI Reasoning • เหตุผลทางการแพทย์</p>
                  <p class="text-sm text-slate-300 leading-relaxed">${escapeHtml(r.primary_diagnosis?.explanation)}</p>
                </div>
              </div>

              <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-6 shadow-xl">
                <h3 class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                  <i data-lucide="activity" class="w-4 h-4 text-cyan-400"></i> Differential Diagnoses
                </h3>
                <div class="space-y-3">
                  ${diffsHtml}
                </div>
              </div>

              ${refsHtml}
            </div>

            <!-- Column 2: Action Plan -->
            <div class="space-y-6">
              <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-6 shadow-xl">
                <h3 class="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                  <i data-lucide="clipboard-list" class="w-4 h-4"></i> Recommended Action Plan
                </h3>
                <p class="text-sm text-slate-300 leading-relaxed bg-[#050B14] p-4 rounded-xl border border-white/5">
                  ${escapeHtml(r.triage_recommendation)}
                </p>
                ${audioHtml}
              </div>

              ${medsHtml}
              ${warningsHtml}
            </div>
          </div>
        </div>
      `;
    } else {
      rightPanel.innerHTML = `
        <div class="h-full min-h-[500px] flex flex-col items-center justify-center bg-[#0D1527]/50 border border-white/5 rounded-[32px] text-slate-500 p-8">
          <div class="relative mb-8">
            <div class="absolute inset-0 bg-cyan-500/20 blur-xl rounded-full animate-pulse"></div>
            <div class="w-24 h-24 bg-[#050B14] border border-white/10 rounded-full flex items-center justify-center relative z-10">
              <i data-lucide="stethoscope" class="w-10 h-10 text-cyan-400/80"></i>
            </div>
          </div>
          <h3 class="text-lg font-bold text-slate-200 mb-2">หมอคับ • System Initialized</h3>
          <p class="text-sm text-slate-400 max-w-md text-center leading-relaxed">
            กรุณาระบุระยะเวลา สัญญาณชีพ หรือรายละเอียดอาการของคุณด้านซ้าย แล้วกด <span class="text-white font-bold">Run Diagnostics</span> เพื่อเริ่มการวิเคราะห์เชิงลึกโดยหมอคับ (AI Doctor OS)
          </p>
        </div>
      `;
    }
  }

  if (window.lucide) {
    window.lucide.createIcons();
  }
  bindDynamicEvents();
}

function bindDynamicEvents() {
  document.querySelectorAll('.duration-btn').forEach((btn) => {
    btn.onclick = () => {
      state.duration = btn.getAttribute('data-duration');
      renderApp();
    };
  });

  document.querySelectorAll('.quick-chip').forEach((chip) => {
    chip.onclick = () => {
      const val = chip.getAttribute('data-chip');
      if (!state.symptoms.includes(val)) {
        state.symptoms = state.symptoms ? `${state.symptoms.trim()} ${val}` : val;
        const textarea = document.getElementById('symptomsInput');
        if (textarea) textarea.value = state.symptoms;
        renderApp();
      }
    };
  });

  const removeImgBtn = document.getElementById('removeImageBtn');
  if (removeImgBtn) {
    removeImgBtn.onclick = () => {
      state.image = null;
      state.imageMetrics = null;
      const fileInput = document.getElementById('imageFileInput');
      if (fileInput) fileInput.value = '';
      renderApp();
    };
  }

  const toggleAudioBtn = document.getElementById('toggleAudioBtn');
  if (toggleAudioBtn) toggleAudioBtn.onclick = toggleAudioPlayback;

  const printSummaryBtn = document.getElementById('printSummaryBtn');
  if (printSummaryBtn) {
    printSummaryBtn.onclick = () => window.print();
  }

  document.querySelectorAll('.history-item-btn').forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.getAttribute('data-history-id'));
      const found = state.history.find((h) => h.id === id);
      if (found) {
        state.duration = found.duration;
        state.symptoms = found.symptoms === 'วิเคราะห์จากรูปภาพอาการ' ? '' : found.symptoms;
        state.result = found.result;
        state.engineSource = found.engineSource || 'หมอคับ Clinical XAI Engine v3.0';
        prepareAudioBriefing(found.result?.voice_summary || '').then(() => renderApp());
      }
    };
  });
}

window.addEventListener('DOMContentLoaded', () => {
  loadSavedState();

  // Medical Disclaimer Checkbox & Accept Button Gate
  const consentCheckbox = document.getElementById('consentCheckbox');
  const acceptDisclaimerBtn = document.getElementById('acceptDisclaimerBtn');
  if (consentCheckbox && acceptDisclaimerBtn) {
    consentCheckbox.addEventListener('change', () => {
      acceptDisclaimerBtn.disabled = !consentCheckbox.checked;
    });
  }
  if (acceptDisclaimerBtn) {
    acceptDisclaimerBtn.onclick = () => {
      if (consentCheckbox && !consentCheckbox.checked) return;
      state.disclaimerAccepted = true;
      try { localStorage.setItem('morkrub_medical_consent_v3', 'accepted'); } catch (e) {}
      renderApp();
    };
  }

  // Top-Right Emergency Button & Modal (Replacing JJ/Baby)
  const openEmergencyBtn = document.getElementById('openEmergencyModalBtn');
  const closeEmergencyBtn = document.getElementById('closeEmergencyModalBtn');
  const emergencyModal = document.getElementById('emergencyModal');

  if (openEmergencyBtn && emergencyModal) {
    openEmergencyBtn.onclick = () => {
      emergencyModal.classList.remove('hidden');
      emergencyModal.classList.add('flex');
    };
  }
  if (closeEmergencyBtn && emergencyModal) {
    closeEmergencyBtn.onclick = () => {
      emergencyModal.classList.add('hidden');
      emergencyModal.classList.remove('flex');
    };
  }

  // Vital Signs Inputs
  const vitalTemp = document.getElementById('vitalTempInput');
  const vitalHr = document.getElementById('vitalHrInput');
  const vitalSpo2 = document.getElementById('vitalSpo2Input');
  if (vitalTemp) vitalTemp.addEventListener('input', (e) => { state.vitals.temp = e.target.value; });
  if (vitalHr) vitalHr.addEventListener('input', (e) => { state.vitals.hr = e.target.value; });
  if (vitalSpo2) vitalSpo2.addEventListener('input', (e) => { state.vitals.spo2 = e.target.value; });

  // Symptoms Textarea
  const textarea = document.getElementById('symptomsInput');
  if (textarea) {
    textarea.addEventListener('input', (e) => {
      state.symptoms = e.target.value;
      const runBtn = document.getElementById('runDiagnosticsBtn');
      if (runBtn) runBtn.disabled = state.loading || (!state.symptoms.trim() && !state.image);
    });
  }

  // Image Upload
  const fileInput = document.getElementById('imageFileInput');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onloadend = async () => {
          state.image = reader.result;
          state.imageMetrics = await analyzeImagePixels(state.image);
          renderApp();
        };
        reader.readAsDataURL(file);
      }
    });
  }

  const runBtn = document.getElementById('runDiagnosticsBtn');
  if (runBtn) runBtn.onclick = analyzeSymptoms;

  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  if (clearHistoryBtn) {
    clearHistoryBtn.onclick = () => {
      state.history = [];
      try { localStorage.removeItem('morkrub_triage_history'); } catch (e) {}
      renderApp();
    };
  }

  // Apple Guideline 5.1.1(v) Complete Data Reset Modal
  const openDeleteDataModalBtn = document.getElementById('openDeleteDataModalBtn');
  const cancelDeleteDataBtn = document.getElementById('cancelDeleteDataBtn');
  const confirmDeleteDataBtn = document.getElementById('confirmDeleteDataBtn');
  const deleteDataModal = document.getElementById('deleteDataModal');

  if (openDeleteDataModalBtn && deleteDataModal) {
    openDeleteDataModalBtn.onclick = () => {
      deleteDataModal.classList.remove('hidden');
      deleteDataModal.classList.add('flex');
    };
  }
  if (cancelDeleteDataBtn && deleteDataModal) {
    cancelDeleteDataBtn.onclick = () => {
      deleteDataModal.classList.add('hidden');
      deleteDataModal.classList.remove('flex');
    };
  }
  if (confirmDeleteDataBtn && deleteDataModal) {
    confirmDeleteDataBtn.onclick = () => {
      try {
        localStorage.removeItem('morkrub_triage_history');
        localStorage.removeItem('morkrub_medical_consent_v3');
      } catch (e) {}
      state.history = [];
      state.result = null;
      state.symptoms = '';
      state.image = null;
      state.vitals = { temp: '', hr: '', spo2: '' };
      state.disclaimerAccepted = false;
      deleteDataModal.classList.add('hidden');
      deleteDataModal.classList.remove('flex');
      renderApp();
    };
  }

  const audioEl = document.getElementById('briefingAudio');
  if (audioEl) {
    audioEl.addEventListener('ended', () => {
      if (!state.usingSpeechSynth) {
        state.isPlaying = false;
        renderApp();
      }
    });
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }

  renderApp();
});


window.acceptMedicalDisclaimer = function() {
  const cb = document.getElementById('consentCheckbox');
  if (cb && !cb.checked) return;
  state.disclaimerAccepted = true;
  try { localStorage.setItem('morkrub_medical_consent_v3', 'accepted'); } catch (e) {}
  const gate = document.getElementById('medicalDisclaimerGate');
  if (gate) {
    gate.classList.add('hidden');
    gate.classList.remove('flex');
    gate.style.display = 'none';
  }
  document.body.style.overflow = '';
  renderApp();
};

window.toggleConsentCheckbox = function(checked) {
  const btn = document.getElementById('acceptDisclaimerBtn');
  if (btn) btn.disabled = !checked;
};

window.openEmergencyModal = function() {
  const m = document.getElementById('emergencyModal');
  if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
};

window.closeEmergencyModal = function() {
  const m = document.getElementById('emergencyModal');
  if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
};

}
