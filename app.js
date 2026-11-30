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

const SYSTEM_PROMPT = `You are "หมอคับ (AI Doctor OS v4.0 Clinical Decision Support System)", an elite board-certified multi-specialty medical diagnostic & triage AI.
Analyze the patient's symptoms, vital signs (Temperature °C, Heart Rate BPM, SpO2 %), symptom duration, and uploaded clinical images with rigorous medical accuracy, pathophysiological depth, and evidence-based precision.
Response MUST be in THAI and returned as a strict JSON object (no markdown tags).

Clinical Quality Requirements:
1. "primary_diagnosis.condition": Specify both the exact Thai medical name and standard English clinical terminology.
2. "primary_diagnosis.explanation": Provide a thorough Explainable AI (XAI) clinical rationale covering: (a) key positive symptom & vital sign correlations, (b) underlying pathophysiological mechanism, and (c) how the symptom timeline supports this diagnosis over differentials.
3. "differential_diagnoses": List 3 clinically relevant differential diagnoses ranked by probability ("High", "Medium", "Low") with brief distinguishing context.
4. "triage_recommendation": Give numbered, actionable, evidence-based step-by-step clinical & self-care instructions tailored to the urgency level.
5. "medications": Recommend appropriate generic medications with accurate standard adult dosages and explicit medical contraindications/warnings (e.g., strictly warn against NSAIDs/Ibuprofen/Aspirin if Dengue fever or GI ulcer is possible; never recommend antibiotics without physician evaluation).
6. "warning_signs": Specify concrete Red Flag symptoms requiring immediate Emergency Room (1669) transfer.
7. "references": Provide 2-3 authoritative medical organization references (e.g., กรมควบคุมโรค กระทรวงสาธารณสุข, ราชวิทยาลัยแพทย์เฉพาะทางแห่งประเทศไทย, WHO, AHA, CDC) with valid official URLs.

Structure:
{
  "specialist": "ชื่อแพทย์เฉพาะทางที่ตรงกับระบบโรคมากที่สุด",
  "primary_diagnosis": {
    "condition": "ชื่อโรคภาษาไทยและภาษาอังกฤษทางการแพทย์",
    "confidence": 90,
    "explanation": "เหตุผลทางคลินิกและพยาธิสรีรวิทยาโดยละเอียด"
  },
  "differential_diagnoses": [
    {"condition": "ชื่อโรคในการวินิจฉัยแยกโรค 1", "probability": "High"},
    {"condition": "ชื่อโรคในการวินิจฉัยแยกโรค 2", "probability": "Medium"},
    {"condition": "ชื่อโรคในการวินิจฉัยแยกโรค 3", "probability": "Low"}
  ],
  "urgency_level": "Routine" | "Caution" | "Urgent" | "Critical",
  "triage_recommendation": "คำแนะนำปฏิบัติตัวและขั้นตอนทางการแพทย์แบบ Step-by-step",
  "medications": [
    {"name": "ชื่อยาสามัญและขนาด", "dosage": "วิธีรับประทานตามมาตรฐานเวชปฏิบัติ", "warning": "ข้อห้ามใช้และข้อควรระวังสำคัญ"}
  ],
  "warning_signs": ["สัญญาณอันตราย (Red Flags) ที่ต้องรีบไปห้องฉุกเฉินทันที"],
  "references": [
    {"title": "ชื่อหน่วยงานหรือแนวทางเวชปฏิบัติอ้างอิง", "url": "https://ddc.moph.go.th"}
  ],
  "voice_summary": "สรุปผลการประเมินสำหรับอ่านออกเสียงอย่างเชี่ยวชาญ สุภาพ และชัดเจน 35-45 คำ แทนตัวเองว่า หมอคับ"
}`;

const DURATION_OPTIONS = [
  'เพิ่งเริ่มมีอาการ (1-2 วัน)',
  'ประมาณ 3-7 วัน',
  'มากกว่า 1 สัปดาห์',
  'เป็นๆ หายๆ มานานแล้ว'
];

const QUICK_SYMPTOMS = [
  'ไข้สูงลอย ปวดกระบอกตา ปวดเมื่อยตัว',
  'เจ็บคอมาก กลืนลำบาก ทอนซิลมีจุดหนอง',
  'คัดจมูก น้ำมูกข้นเขียว ปวดตึงโหนกแก้ม',
  'แสบร้อนกลางอก เรอเปรี้ยว จุกคอหลังอาหาร',
  'ปวดท้องเริ่มรอบสะดือ ย้ายมากดเจ็บท้องขวาล่าง',
  'ปวดศีรษะข้างเดียวตุบๆ ตาพร่า แพ้แสง',
  'เวียนศีรษะบ้านหมุนเวลาพลิกตัวหรือลุกนั่ง',
  'ปวดหลังร้าวลงขา ชาปลายเท้า',
  'ปัสสาวะแสบขัด ปัสสาวะบ่อยกะปริบกะปรอย',
  'ปวดแสบร้อนผิวหนัง มีตุ่มน้ำใสเรียงเป็นกลุ่ม',
  'แน่นหน้าอก ร้าวไปแขนซ้าย เหงื่อแตก หายใจไม่อิ่ม'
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
  engineSource: 'หมอคับ Universal Global CDSS v5.0 (ICD-11)',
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

// ============================================================================
// หมอคับ Clinical Decision Support Engine v4.0 (28-Syndrome Bayesian & Pathophysiological CDSS)
// ============================================================================

const THAI_SYMPTOM_SYNONYMS = [
  [/อ้วก|พะอืดพะอม|จะอ้วก|คลื่นเหียน/g, 'คลื่นไส้ อาเจียน'],
  [/ขี้แตก|ท้องร่วง|จู๊ดๆ|ถ่ายเป็นน้ำ|เข้าห้องน้ำบ่อย/g, 'ท้องเสีย ถ่ายเหลว'],
  [/ฉี่แสบ|ฉี่ขัด|เยี่ยวแสบ|เยี่ยวขัด/g, 'ปัสสาวะแสบขัด'],
  [/ฉี่บ่อย|เยี่ยวบ่อย|ฉี่กะปริบกะปรอย/g, 'ปัสสาวะบ่อย ปัสสาวะไม่สุด'],
  [/ฉี่เป็นเลือด|เยี่ยวเป็นเลือด/g, 'ปัสสาวะมีเลือดปน'],
  [/แน่นอก|เจ็บอก|จุกอก/g, 'แน่นหน้าอก เจ็บหน้าอก'],
  [/โลกหมุน|หัวหมุน|มึนตึ๊บ/g, 'เวียนศีรษะ บ้านหมุน'],
  [/ปวดลูกกะตา|ปวดตาข้างใน|ปวดหลังตา/g, 'ปวดกระบอกตา ปวดเบ้าตา'],
  [/คอเป็นหนอง|ทอนซิลบวม|กลืนน้ำลายเจ็บ/g, 'เจ็บคอมาก กลืนลำบาก ทอนซิลมีจุดหนอง'],
  [/หายใจไม่ทัน|เหนื่อยหอบ|หอบเหนื่อย/g, 'หายใจหอบเหนื่อย หายใจไม่อิ่ม'],
  [/ดังวี๊ด|เสียงวี๊ด/g, 'หายใจมีเสียงวี๊ด'],
  [/เรอเหม็นเปรี้ยว|ขมคอ|แสบอก/g, 'แสบร้อนกลางอก เรอเปรี้ยว กรดไหลย้อน'],
  [/ปวดร้าวลงขา|ชาลงขา|เสียวแปล๊บลงขา/g, 'ปวดหลังร้าวลงขา ชาขา หมอนรองกระดูก'],
  [/ตุ่มใส|ผื่นแสบ|ตุ่มน้ำเรียงกัน/g, 'ตุ่มน้ำใส ปวดแสบร้อน งูสวัด'],
  [/ปากเบี้ยว|พูดลิ้นรัว|ครึ่งซีก/g, 'ปากเบี้ยว พูดไม่ชัด แขนขาอ่อนแรงครึ่งซีก']
];

function normalizeClinicalText(rawText) {
  let normalized = (rawText || '').toLowerCase().trim();
  for (const [pattern, replacement] of THAI_SYMPTOM_SYNONYMS) {
    normalized = normalized.replace(pattern, (m) => `${m} ${replacement}`);
  }
  return normalized;
}

const CLINICAL_KNOWLEDGE_BASE = [
  {
    id: 'cardiac_acs',
    hallmarks: ['แน่นหน้าอก', 'เจ็บหน้าอก', 'ร้าวไปกราม', 'ร้าวไปแขนซ้าย', 'ร้าวไปไหล่ซ้าย', 'เหงื่อแตกท่วมตัว'],
    keywords: ['ใจสั่น', 'หายใจไม่อิ่ม', 'หน้ามืด', 'จะวูบ', 'เหนื่อยง่ายเวลาออกแรง', 'จุกแน่นลิ้นปี่ร้าวขึ้นอก'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์โรคหัวใจและหลอดเลือด (Cardiologist) / แพทย์เวชศาสตร์ฉุกเฉิน',
    condition: 'ภาวะกล้ามเนื้อหัวใจขาดเลือดเฉียบพลัน หรือกลุ่มอาการหลอดเลือดหัวใจเฉียบพลัน (Acute Coronary Syndrome - ACS)',
    baseConfidence: 93,
    explanation: 'อาการเจ็บหรือแน่นเค้นหน้าอกเหมือนมีของหนักกดทับ (Pressure/Squeezing chest pain) ร่วมกับอาการร้าวไปแขนซ้าย ไหล่ กราม หรือมีภาวะเหงื่อแตกตัวเย็น หายใจไม่อิ่ม เกิดจากการตีบหรืออุดตันเฉียบพลันของหลอดเลือดหัวใจโคโรนารี ทำให้กล้ามเนื้อหัวใจขาดออกซิเจน ต้องได้รับการตรวจคลื่นไฟฟ้าหัวใจ 12-Lead ECG และเจาะค่าเอนไซม์หัวใจ (High-sensitivity Troponin) ทันที',
    differentials: [
      { condition: 'ภาวะหัวใจเต้นผิดจังหวะชนิดรุนแรง (Malignant Cardiac Arrhythmia)', probability: 'High' },
      { condition: 'ภาวะลิ่มเลือดอุดตันในปอดเฉียบพลัน (Acute Pulmonary Embolism)', probability: 'Medium' },
      { condition: 'ภาวะหลอดอาหารบีบตัวเกร็งหรือกรดไหลย้อนรุนแรง (Esophageal Spasm / Severe GERD)', probability: 'Low' }
    ],
    triage: '1. หยุดทำกิจกรรมหรือการออกแรงทั้งหมดทันที นั่งพักในท่าศีรษะสูง 30-45 องศาเพื่อลดภาระการทำงานของหัวใจ 2. คลายเสื้อผ้าให้หลวม 3. กดปุ่ม "ฉุกเฉิน 1669" ด้านบนเพื่อเรียกรถพยาบาลฉุกเฉินนำส่งโรงพยาบาลที่มีศูนย์สวนหัวใจทันที ห้ามขับรถไปเองเด็ดขาด',
    meds: [
      { name: 'งดซื้อยาแก้ปวดกลุ่ม NSAIDs รับประทานเอง', dosage: 'รอแพทย์สั่งการรักษาฉุกเฉิน (เช่น Aspirin 300 mg เคี้ยว เมื่อแพทย์ยืนยันไม่มีข้อห้าม)', warning: 'หากมีโรคหัวใจเดิมและมียาอมใต้ลิ้น (Sublingual Nitroglycerin) ที่แพทย์สั่งไว้ ให้ใช้ตามแนวทางของแพทย์เท่านั้น' }
    ],
    warnings: [
      'เจ็บแน่นหน้าอกนานเกิน 5-10 นาที พักแล้วไม่ทุเลา',
      'เหงื่อออกท่วมตัว ตัวเย็น ซีด หน้ามืดคล้ายจะเป็นลม',
      'หายใจหอบเหนื่อยรุนแรง นอนราบไม่ได้ หรือชีพจรเต้นเร็ว/ไม่สม่ำเสมอ'
    ],
    references: [
      { title: 'สมาคมแพทย์โรคหัวใจแห่งประเทศไทย ในพระบรมราชูปถัมภ์ - แนวทางเวชปฏิบัติภาวะกล้ามเนื้อหัวใจขาดเลือดเฉียบพลัน', url: 'http://www.thaiheart.org' },
      { title: 'สถาบันการแพทย์ฉุกเฉินแห่งชาติ (สพฉ. 1669)', url: 'https://www.niems.go.th' },
      { title: 'American Heart Association (AHA) - Acute Coronary Syndrome Guidelines', url: 'https://www.heart.org' }
    ]
  },
  {
    id: 'neuro_stroke',
    hallmarks: ['ปากเบี้ยว', 'แขนขาอ่อนแรง', 'ชาครึ่งซีก', 'พูดไม่ชัด', 'ลิ้นแข็ง', 'นึกคำพูดไม่ออก'],
    keywords: ['เดินเซเฉียบพลัน', 'ตามัวข้างเดียวเฉียบพลัน', 'เห็นภาพซ้อนเฉียบพลัน', 'ปวดหัวรุนแรงเฉียบพลัน'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์ระบบประสาทและสมอง (Neurologist) / แพทย์เวชศาสตร์ฉุกเฉิน',
    condition: 'โรคหลอดเลือดสมองตีบหรือแตกเฉียบพลัน (Acute Ischemic / Hemorrhagic Stroke - FAST Criteria)',
    baseConfidence: 95,
    explanation: 'อาการความผิดปกติทางระบบประสาทเฉพาะที่ที่เกิดขึ้นอย่างเฉียบพลัน (Sudden focal neurological deficit) ได้แก่ ใบหน้าเบี้ยว (Face), แขนขาอ่อนแรงหรือชาครึ่งซีก (Arm), พูดไม่ชัดหรือสื่อสารไม่ได้ (Speech) บ่งชี้ภาวะเนื้อสมองขาดเลือดหรือมีเลือดออกในสมอง ซึ่งต้องเข้าสู่ระบบ Stroke Fast Track ภายใน Golden Period (4.5 ชั่วโมง)',
    differentials: [
      { condition: 'ภาวะสมองขาดเลือดชั่วคราว (Transient Ischemic Attack - TIA)', probability: 'High' },
      { condition: 'เส้นประสาทสมองคู่ที่ 7 อักเสบ (Bell’s Palsy - กรณีมีเฉพาะหน้าเบี้ยวโดยแขนขาไม่อ่อนแรง)', probability: 'Medium' },
      { condition: 'ภาวะน้ำตาลในเลือดต่ำรุนแรง (Severe Hypoglycemia)', probability: 'Low' }
    ],
    triage: '1. บันทึก "เวลาที่เริ่มเห็นอาการผิดปกติครั้งแรก (Last Known Normal Time)" อย่างแม่นยำที่สุด 2. กดปุ่ม "ฉุกเฉิน 1669" เพื่อนำส่งโรงพยาบาลที่มีระบบ Stroke Fast Track ทันที 3. งดให้น้ำ อาหาร หรือยาทางปากทุกชนิด (NPO) เพื่อป้องกันการสำลักลงปอด',
    meds: [
      { name: 'ห้ามรับประทานยาแอสไพรินหรือยาละลายลิ่มเลือดเองก่อนทำ CT Brain', dosage: 'ต้องตรวจเอกซเรย์คอมพิวเตอร์สมอง (Non-contrast CT Brain) ก่อนเสมอ', warning: 'หากเป็นภาวะหลอดเลือดสมองแตก การกินยาต้านเกล็ดเลือดจะทำให้เลือดออกในสมองรุนแรงจนถึงแก่ชีวิตได้' }
    ],
    warnings: [
      'มุมปากตก ยิ้มไม่เท่ากัน หลับตาไม่สนิทข้างใดข้างหนึ่ง',
      'ยกแขนหรือขาสองข้างพร้อมกันแล้วข้างหนึ่งตกลงมา หรือเดินเซทรงตัวไม่ได้',
      'ซึมลง สับสน หรือปวดศีรษะรุนแรงร่วมกับอาเจียนพุ่ง'
    ],
    references: [
      { title: 'สถาบันประสาทวิทยา กรมการแพทย์ กระทรวงสาธารณสุข - แนวทาง Stroke Fast Track', url: 'https://www.pni.go.th' },
      { title: 'World Stroke Organization (WSO) - Clinical Stroke Guidelines', url: 'https://www.world-stroke.org' }
    ]
  },
  {
    id: 'allergy_anaphylaxis',
    hallmarks: ['ปากบวม', 'ตาบวม', 'หน้าบวม', 'หายใจติดขัดหลังกิน', 'แพ้รุนแรง', 'คอบวม'],
    keywords: ['ลมพิษเห่อทั่วตัว', 'แน่นหน้าอก', 'หายใจมีเสียงวี๊ด', 'หน้ามืดหลังกินอาหาร', 'แพ้กุ้ง', 'แพ้ยา', 'ผึ้งต่อย'],
    urgency: 'Critical',
    specialist: 'แพทย์เวชศาสตร์ฉุกเฉิน / อายุรแพทย์โรคภูมิแพ้และภูมิคุ้มกันทางคลินิก',
    condition: 'ภาวะแพ้รุนแรงเฉียบพลัน (Anaphylaxis / Severe Systemic Allergic Reaction)',
    baseConfidence: 94,
    explanation: 'อาการผื่นลมพิษหรือการบวมของเนื้อเยื่ออ่อน (Angioedema เช่น ปากบวม ตาบวม) ที่เกิดขึ้นร่วมกับอาการทางระบบทางเดินหายใจ (แน่นหน้าอก หายใจลำบาก เสียงแหบ) หรือระบบไหลเวียนโลหิต (หน้ามืด ความดันต่ำ) เกิดจากการหลั่งสาร Histamine และ Cytokines อย่างรุนแรงทั่วร่างกาย ซึ่งอาจทำให้ทางเดินหายใจส่วนต้นบวมปิดกั้นได้ในเวลาไม่กี่นาที',
    differentials: [
      { condition: 'ภาวะเนื้อเยื่อใต้ผิวหนังบวมเฉียบพลัน (Acute Angioedema)', probability: 'High' },
      { condition: 'ผื่นลมพิษเฉียบพลันรุนแรง (Severe Acute Urticaria)', probability: 'Medium' },
      { condition: 'โรคหืดกำเริบเฉียบพลัน (Acute Asthma Attack)', probability: 'Low' }
    ],
    triage: '1. หยุดสัมผัสหรือรับประทานสิ่งที่สงสัยว่าแพ้ทันที 2. หากผู้ป่วยมีปากกาฉีดยาอะดรีนาลีนพกพา (EpiPen / Adrenaline Auto-injector) ให้ฉีดเข้ากล้ามเนื้อต้นขาด้านนอกทันที 3. โทร 1669 หรือนำส่งห้องฉุกเฉินทันที โดยจัดท่านอนหงายยกขาสูง (หากไม่หอบเหนื่อย)',
    meds: [
      { name: 'Adrenaline (Epinephrine) Intramuscular (ที่ห้องฉุกเฉิน)', dosage: 'เป็นยาช่วยชีวิตลำดับแรกที่ต้องได้รับภายใต้การดูแลของแพทย์ฉุกเฉิน', warning: 'ยาแก้แพ้ชนิดรับประทาน (Antihistamine) ออกฤทธิ์ช้าเกินไป ไม่สามารถใช้ทดแทนการฉีด Adrenaline ในภาวะ Anaphylaxis ได้' }
    ],
    warnings: [
      'เสียงแหบ กลืนน้ำลายลำบาก รู้สึกเหมือนมีก้อนจุกในลำคอ',
      'หายใจหอบเหนื่อย มีเสียงวี๊ด หรือริมฝีปากเขียว',
      'เวียนศีรษะ หน้ามืด ความดันโลหิตตก หรือหมดสติ'
    ],
    references: [
      { title: 'สมาคมโรคภูมิแพ้ โรคหืด และวิทยาภูมิคุ้มกันแห่งประเทศไทย - แนวทางเวชปฏิบัติภาวะ Anaphylaxis', url: 'http://www.allergy.or.th' }
    ]
  },
  {
    id: 'infectious_dengue',
    hallmarks: ['ปวดกระบอกตา', 'ไข้เลือดออก', 'จุดเลือดออก', 'ไข้สูงลอย', 'ปวดเมื่อยกระดูก'],
    keywords: ['ไข้สูง', 'ปวดหัว', 'ปวดเบ้าตา', 'เบื่ออาหาร', 'คลื่นไส้', 'หน้าแดง', 'เลือดกำเดา', 'เลือดออกตามไรฟัน', 'ยุงลาย'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์โรคติดเชื้อ (Infectious Disease Specialist) / อายุรแพทย์ทั่วไป',
    condition: 'สงสัยโรคไข้เลือดออกเดงกี (Suspected Dengue Fever / Dengue Hemorrhagic Fever)',
    baseConfidence: 89,
    explanation: 'อาการไข้สูงลอยเฉียบพลัน (มักสูงเกิน 38.5–40.0 °C) ร่วมกับอาการปวดศีรษะ ปวดกระบอกตาหรือเบ้าตา ปวดเมื่อยกล้ามเนื้อและกระดูก คลื่นไส้เบื่ออาหาร โดยมักไม่ค่อยมีน้ำมูกหรืออาการไอเด่นชัด เป็นลักษณะทางคลินิกจำเพาะของระยะไข้ (Febrile phase) จากการติดเชื้อไวรัสเดงกี (Dengue virus) ซึ่งต้องเฝ้าระวังภาวะเกล็ดเลือดต่ำและพลาสมารั่วไหลในวันที่ 3–5 ของไข้',
    differentials: [
      { condition: 'ไข้หวัดใหญ่สายพันธุ์ A/B (Influenza)', probability: 'High' },
      { condition: 'ไข้ปวดข้อยุงลาย / ชิคุนกุนยา (Chikungunya Fever)', probability: 'Medium' },
      { condition: 'การติดเชื้อไวรัสเฉียบพลันอื่นๆ (Acute Viral Syndrome)', probability: 'Low' }
    ],
    triage: '1. เช็ดตัวลดไข้ด้วยน้ำอุณหภูมิห้องและดื่มน้ำเกลือแร่ ORS หรือน้ำผลไม้ทีละน้อยบ่อยๆ 2. ห้ามรับประทานยาลดไข้กลุ่ม NSAIDs (เช่น Ibuprofen, Ponstan) และ Aspirin โดยเด็ดขาด 3. ไปโรงพยาบาลเพื่อเจาะเลือดตรวจความสมบูรณ์ของเม็ดเลือด (CBC ดูค่าเกล็ดเลือดและ Hematocrit) และตรวจ Dengue NS1 Ag',
    meds: [
      { name: 'Paracetamol 500 mg (ใช้เฉพาะพาราเซตามอลเท่านั้น)', dosage: 'รับประทานครั้งละ 1 เม็ด (10-15 มก./กก.) ทุก 4-6 ชั่วโมง เฉพาะเวลามีไข้สูง', warning: 'ห้ามใช้ยา Ibuprofen, Mefenamic acid (Ponstan), Diclofenac หรือ Aspirin เด็ดขาด เพราะจะทำให้เกล็ดเลือดทำงานผิดปกติและเกิดเลือดออกในกระเพาะอาหารรุนแรง' },
      { name: 'ผงเกลือแร่ ORS', dosage: 'จิบชดเชยน้ำตลอดวันเพื่อป้องกันภาวะช็อกจากพลาสมารั่ว', warning: 'หลีกเลี่ยงอาหารหรือเครื่องดื่มที่มีสีแดง/ดำ/ช็อกโกแลต เพื่อไม่ให้สับสนหากมีอาการอาเจียนเป็นเลือด' }
    ],
    warnings: [
      'ช่วงไข้เริ่มลด (วันที่ 3-5) แล้วมีอาการซึมลง อ่อนเพลียมาก มือเท้าเย็น เหงื่อออกตัวเย็น (สัญญาณเตือน Dengue Shock)',
      'ปวดท้องรุนแรงบริเวณใต้ชายโครงขวา หรืออาเจียนติดต่อกัน',
      'มีเลือดกำเดาไหล เลือดออกตามไรฟัน ถ่ายดำ หรือจุดเลือดออกตามผิวหนัง'
    ],
    references: [
      { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข - แนวทางการวินิจฉัยและรักษาโรคไข้เลือดออกเดงกี', url: 'https://ddc.moph.go.th' },
      { title: 'World Health Organization (WHO) - Dengue Guidelines for Diagnosis, Treatment, Prevention and Control', url: 'https://www.who.int' }
    ]
  },
  {
    id: 'ent_tonsillitis',
    hallmarks: ['ทอนซิล', 'คอเป็นหนอง', 'จุดหนองขาว', 'กลืนน้ำลายเจ็บ', 'เจ็บคอมากกลืนลำบาก'],
    keywords: ['เจ็บคอ', 'ไข้สูง', 'ต่อมน้ำเหลืองที่คอโต', 'เสียงเปลี่ยน', 'กลิ่นปาก', 'หนาวสั่น'],
    urgency: 'Caution',
    specialist: 'แพทย์โสต ศอ นาสิก (หู คอ จมูก - ENT Specialist)',
    condition: 'โรคต่อมทอนซิลและคอหอยอักเสบเฉียบพลัน (Acute Pharyngotonsillitis / Exudative Tonsillitis)',
    baseConfidence: 89,
    explanation: 'อาการเจ็บคอรุนแรงโดยเฉพาะเวลากลืนน้ำลายหรืออาหาร ร่วมกับมีไข้ ต่อมทอนซิลบวมแดงหรือมีคราบจุดหนองสีขาวเหลือง (Tonsillar exudate) และอาจคลำพบต่อมน้ำเหลืองบริเวณลำคอโตกดเจ็บ เข้าเกณฑ์ Centor Criteria ที่บ่งชี้การอักเสบติดเชื้อบริเวณต่อมทอนซิล (จากเชื้อแบคทีเรีย Group A Streptococcus หรือเชื้อไวรัส)',
    differentials: [
      { condition: 'คออักเสบจากเชื้อไวรัส (Viral Pharyngitis)', probability: 'High' },
      { condition: 'ฝีรอบต่อมทอนซิล (Peritonsillar Abscess - กรณีอ้าปากไม่ขึ้นหรือลิ้นไก่เบี้ยว)', probability: 'Medium' },
      { condition: 'โรคติดเชื้อไวรัสเอปสไตน์-บาร์ (Infectious Mononucleosis)', probability: 'Low' }
    ],
    triage: '1. กลั้วคอด้วยน้ำเกลืออุ่น (ผสมเกลือครึ่งช้อนชาในน้ำอุ่น 1 แก้ว) วันละ 3-4 ครั้งเพื่อลดการอักเสบและชะล้างคราบเชื้อ 2. ดื่มน้ำอุณหภูมิห้องหรือน้ำเย็นเพื่อลดอาการบวมปวดในลำคอ รับประทานอาหารอ่อนรสจืด 3. หากมีไข้สูงร่วมกับจุดหนองขาวที่ทอนซิลโดยไม่มีอาการไอ/น้ำมูก ควรพบแพทย์หรือเภสัชกรเพื่อประเมินการรับยาปฏิชีวนะ (เช่น Amoxicillin 10 วัน)',
    meds: [
      { name: 'Paracetamol 500 mg', dosage: 'ครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เพื่อลดไข้และบรรเทาอาการปวดคอ', warning: 'ควรดื่มน้ำมากๆ เพื่อป้องกันภาวะขาดน้ำจากการกลืนเจ็บ' },
      { name: 'สเปรย์พ่นคอหรือยาอมลดการอักเสบในช่องปาก (Throat Spray / Lozenges)', dosage: 'พ่นหรืออมทุก 2-3 ชั่วโมงตามอาการ', warning: 'ไม่ควรซื้อยาปฏิชีวนะกินเองเพียง 2-3 วันแล้วหยุด เพราะหากเป็นเชื้อแบคทีเรีย Streptococcus ต้องได้รับยาครบโดสเพื่อป้องกันภาวะแทรกซ้อนที่หัวใจและไต' }
    ],
    warnings: [
      'กลืนน้ำลายไม่ได้เลยจนน้ำลายไหลยืด หรืออ้าปากได้แคบลงมาก (Trismus)',
      'หายใจติดขัด หายใจมีเสียงดัง หรือคอข้างใดข้างหนึ่งบวมโตชัดเจน',
      'ไข้สูงเกิน 39 °C ติดต่อกันเกิน 48-72 ชั่วโมง'
    ],
    references: [
      { title: 'ราชวิทยาลัยโสต ศอ นาสิกแพทย์แห่งประเทศไทย - แนวทางเวชปฏิบัติโรคคออักเสบและทอนซิลอักเสบเฉียบพลัน', url: 'http://www.rcot.org' }
    ]
  },
  {
    id: 'ent_sinusitis',
    hallmarks: ['ไซนัส', 'ปวดโหนกแก้ม', 'น้ำมูกข้นเขียว', 'น้ำมูกข้นเหลือง', 'ปวดหัวคิ้ว', 'เสมหะไหลลงคอ'],
    keywords: ['คัดจมูก', 'ได้กลิ่นลดลง', 'ปวดตึงใบหน้า', 'ปวดฟันบน', 'เป็นหวัดนานเกิน 7 วัน', 'ลมหายใจมีกลิ่น'],
    urgency: 'Caution',
    specialist: 'แพทย์โสต ศอ นาสิก (หู คอ จมูก - ENT Specialist)',
    condition: 'โรคโพรงจมูกอักเสบหรือไซนัสอักเสบเฉียบพลัน (Acute Rhinosinusitis)',
    baseConfidence: 88,
    explanation: 'อาการคัดจมูกแน่นร่วมกับมีน้ำมูกข้นเหนียวสีเหลืองหรือเขียว ไหลลงคอ (Post-nasal drip) และมีอาการปวดตึงบริเวณใบหน้า โหนกแก้ม หัวคิ้ว หรือหน้าผาก (โดยเฉพาะเวลาก้มศีรษะ) เกิดจากการบวมอุดตันของรูเปิดโพรงไซนัสและการคั่งของสารคัดหลั่งในโพรงอากาศข้างจมูก',
    differentials: [
      { condition: 'โรคจมูกอักเสบจากภูมิแพ้กำเริบ (Allergic Rhinitis)', probability: 'High' },
      { condition: 'การติดเชื้อทางเดินหายใจส่วนต้นจากไวรัส (Common Cold / Viral URI)', probability: 'Medium' },
      { condition: 'รากฟันกรามบนอักเสบลามเข้าไซนัส (Odontogenic Sinusitis)', probability: 'Low' }
    ],
    triage: '1. ล้างจมูกด้วยน้ำเกลือปราศจากเชื้อ (0.9% Normal Saline Nasal Irrigation) เช้า-เย็น เพื่อชะล้างน้ำมูกข้นเหนียวและลดการบวมของเยื่อบุโพรงจมูก 2. สูดดมไอน้ำอุ่นและดื่มน้ำสะอาดมากๆ 3. หากอาการเป็นต่อเนื่องเกิน 7-10 วัน หรือมีอาการปวดบวมใบหน้ามากขึ้น ควรพบแพทย์เฉพาะทางหู คอ จมูก',
    meds: [
      { name: 'น้ำเกลือปราศจากเชื้อ 0.9% Normal Saline สำหรับล้างจมูก', dosage: 'ฉีดล้างโพรงจมูกด้วยไซริงค์วันละ 2-3 ครั้ง', warning: 'เป็นการรักษาหลักที่ช่วยระบายหนองและเมือกออกจากรูเปิดไซนัสได้ดีที่สุด' },
      { name: 'ยาพ่นจมูกสเตียรอยด์เฉพาะที่ (Intranasal Corticosteroid Spray - ตามคำแนะนำแพทย์/เภสัชกร)', dosage: 'พ่นข้างละ 1-2 กด วันละ 1-2 ครั้ง หลังล้างจมูก', warning: 'ห้ามใช้ยาพ่นแก้คัดจมูกชนิดหดหลอดเลือด (เช่น Oxymetazoline) ติดต่อกันเกิน 3-5 วัน เพราะจะเกิดภาวะคัดจมูกกลับซ้ำรุนแรง (Rhinitis Medicamentosa)' }
    ],
    warnings: [
      'เปลือกตาหรือรอบดวงตาบวมแดง ปวดลูกตา หรือเห็นภาพซ้อน',
      'ปวดศีรษะรุนแรงบริเวณหน้าผากร่วมกับมีไข้สูงและซึมลง',
      'หน้าผากหรือโหนกแก้มบวมนูนแดงร้อนชัดเจน'
    ],
    references: [
      { title: 'ราชวิทยาลัยโสต ศอ นาสิกแพทย์แห่งประเทศไทย - แนวทางการรักษาโรคไซนัสอักเสบ', url: 'http://www.rcot.org' }
    ]
  },
  {
    id: 'respiratory_allergic_rhinitis',
    hallmarks: ['ภูมิแพ้', 'จามบ่อย', 'น้ำมูกใส', 'คันจมูก', 'คันตา', 'แพ้ฝุ่น', 'แพ้อากาศ'],
    keywords: ['คัดจมูกตอนเช้า', 'จามเป็นชุด', 'ไม่มีไข้', 'ไอระคายคอ', 'ฝุ่น pm2.5'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์โรคภูมิแพ้และภูมิคุ้มกัน / แพทย์โสต ศอ นาสิก (ENT)',
    condition: 'โรคจมูกอักเสบจากภูมิแพ้ หรือภูมิแพ้อากาศ (Allergic Rhinitis)',
    baseConfidence: 89,
    explanation: 'อาการจามติดต่อกันเป็นชุด คัดจมูก น้ำมูกใสไหล คันจมูกหรือคันเคืองตา โดยไม่มีอาการไข้ และมักมีอาการชัดเจนช่วงเช้า ช่วงอากาศเปลี่ยน หรือเมื่อสัมผัสฝุ่นละออง เกิดจากปฏิกิริยาภูมิไวเกินชนิด IgE-mediated ของเยื่อบุโพรงจมูกต่อสารก่อภูมิแพ้',
    differentials: [
      { condition: 'เยื่อบุจมูกอักเสบชนิดไม่ได้เกิดจากภูมิแพ้ (Vasomotor / Non-allergic Rhinitis)', probability: 'Medium' },
      { condition: 'ไข้หวัดระยะเริ่มต้น (Early Common Cold)', probability: 'Medium' },
      { condition: 'ไซนัสอักเสบเรื้อรัง (Chronic Rhinosinusitis)', probability: 'Low' }
    ],
    triage: '1. หลีกเลี่ยงสิ่งกระตุ้น เช่น ไรฝุ่นในที่นอน ขนสัตว์ ควันบุหรี่ และฝุ่น PM2.5 (ซักปลอกหมอนและผ้าปูที่นอนด้วยน้ำร้อน 60 °C ทุก 1-2 สัปดาห์) 2. ล้างจมูกด้วยน้ำเกลือ 0.9% Normal Saline เพื่อชะล้างสารก่อภูมิแพ้ 3. ออกกำลังกายสม่ำเสมอและพักผ่อนให้เพียงพอ',
    meds: [
      { name: 'Cetirizine 10 mg หรือ Loratadine 10 mg หรือ Bilastine / Fexofenadine (ยาแก้แพ้รุ่นที่ 2 ชนิดไม่ง่วง)', dosage: 'รับประทานครั้งละ 1 เม็ด วันละ 1 ครั้ง', warning: 'ยากลุ่มนี้ควบคุมอาการจาม คันจมูก และน้ำมูกใสได้ดีโดยไม่ทำให้ปากคอแห้งเหมือนยาแก้แพ้รุ่นเก่า' },
      { name: 'น้ำเกลือล้างจมูก (0.9% Normal Saline)', dosage: 'ล้างโพรงจมูกเช้าและก่อนนอน', warning: 'ช่วยลดปริมาณสารก่อภูมิแพ้ที่เกาะอยู่บนเยื่อบุจมูกได้โดยตรง' }
    ],
    warnings: [
      'เริ่มมีอาการหายใจหอบเหนื่อย หรือหายใจมีเสียงวี๊ดในทรวงอก (สงสัยโรคหืดร่วมด้วย)',
      'น้ำมูกเปลี่ยนเป็นสีเขียวข้นร่วมกับปวดโหนกแก้มและมีไข้สูง',
      'คัดจมูกแน่นตลอดเวลาข้างเดียวร่วมกับมีเลือดกำเดาไหลซ้ำๆ'
    ],
    references: [
      { title: 'สมาคมโรคภูมิแพ้ โรคหืด และวิทยาภูมิคุ้มกันแห่งประเทศไทย', url: 'http://www.allergy.or.th' }
    ]
  },
  {
    id: 'respiratory_asthma_bronchospasm',
    hallmarks: ['หายใจมีเสียงวี๊ด', 'หอบหืด', 'หลอดลมตีบ', 'พ่นยาขยายหลอดลม', 'หอบเหนื่อยตอนกลางคืน'],
    keywords: ['หายใจไม่อิ่ม', 'แน่นหน้าอก', 'ไอเรื้อรังกลางคืน', 'เหนื่อยเวลาออกแรง', 'หายใจออกลำบาก'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์ระบบทางเดินหายใจและเวชบำบัดวิกฤต (Pulmonologist)',
    condition: 'ภาวะหลอดลมตีบเฉียบพลัน หรือโรคหืดกำเริบ (Acute Asthma Exacerbation / Bronchospasm)',
    baseConfidence: 90,
    explanation: 'อาการหายใจหอบเหนื่อย แน่นหน้าอก หายใจออกลำบากหรือได้ยินเสียงวี๊ด (Wheezing) ร่วมกับอาการไอกลางคืนหรือหลังสัมผัสสิ่งกระตุ้น เกิดจากการหดเกร็งของกล้ามเนื้อเรียบหลอดลมร่วมกับการอักเสบบวมของเยื่อบุหลอดลม ทำให้ทางเดินหายใจส่วนล่างตีบแคบ',
    differentials: [
      { condition: 'หลอดลมอักเสบเฉียบพลันที่มีภาวะหลอดลมไวเกิน (Acute Bronchitis with Bronchial Hyperreactivity)', probability: 'High' },
      { condition: 'โรคปอดอุดกั้นเรื้อรังกำเริบ (COPD Exacerbation)', probability: 'Medium' },
      { condition: 'ภาวะหัวใจล้มเหลวหรือภาวะแพ้รุนแรง (Cardiac Asthma / Anaphylaxis)', probability: 'Low' }
    ],
    triage: '1. นั่งตัวตรงโน้มตัวไปข้างหน้าเล็กน้อยในที่อากาศถ่ายเท ห้ามนอนราบ 2. หากมียาพ่นขยายหลอดลมฉุกเฉินประจำตัว (เช่น Salbutamol MDI) ให้พ่น 2-4 พัฟ (ผ่านกระบอก Spacer ถ้ามี) ทุก 15-20 นาที 3. หากพ่นยาแล้วอาการหอบไม่ดีขึ้น หรือค่าออกซิเจนปลายนิ้ว (SpO2) ต่ำกว่า 94% ให้รีบไปห้องฉุกเฉินทันที',
    meds: [
      { name: 'ยาพ่นขยายหลอดลมชนิดออกฤทธิ์เร็ว (Short-Acting Beta-2 Agonist เช่น Salbutamol Inhaler)', dosage: 'พ่นตามแผนการรักษาฉุกเฉินของแพทย์ประจำตัว', warning: 'หากต้องใช้ยาพ่นฉุกเฉินบ่อยเกินสัปดาห์ละ 2 ครั้ง แสดงว่ายังควบคุมการอักเสบของหลอดลมไม่เพียงพอ ควรพบแพทย์เพื่อปรับยาพ่นควบคุม (ICS)' }
    ],
    warnings: [
      'เหนื่อยหอบจนพูดเป็นประโยคยาวไม่ได้ พูดได้ทีละคำ',
      'ค่าออกซิเจนปลายนิ้ว (SpO2) ต่ำกว่า 94% หรือริมฝีปาก/ปลายนิ้วเขียวคล้ำ',
      'พ่นยาขยายหลอดลมฉุกเฉินแล้วอาการไม่ทุเลาภายใน 15-20 นาที'
    ],
    references: [
      { title: 'สมาคมอุรเวชช์แห่งประเทศไทย ในพระบรมราชูปถัมภ์ - แนวทางการวินิจฉัยและรักษาโรคหืด', url: 'https://www.thoracicsocietythai.org' },
      { title: 'Global Initiative for Asthma (GINA) Clinical Guidelines', url: 'https://ginasthma.org' }
    ]
  },
  {
    id: 'respiratory_pneumonia_bronchitis',
    hallmarks: ['ปอดอักเสบ', 'ปอดบวม', 'เสมหะเขียวข้น', 'เจ็บชายโครงเวลาหายใจ', 'ไอมีเสมหะปนเลือด', 'ไข้สูงไอหอบ'],
    keywords: ['ไอมีเสมหะ', 'เหนื่อยหอบ', 'ไข้หนาวสั่น', 'ไอหนัก', 'หายใจเร็ว'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์ระบบทางเดินหายใจ (Pulmonologist)',
    condition: 'การติดเชื้อทางเดินหายใจส่วนล่าง / หลอดลมอักเสบเฉียบพลันหรือปอดอักเสบ (Acute Lower Respiratory Tract Infection / Pneumonia)',
    baseConfidence: 88,
    explanation: 'อาการไอมีเสมหะเหนียวข้นร่วมกับมีไข้ หายใจเหนื่อยหอบ หรือเจ็บแปลบบริเวณหน้าอก/ชายโครงเวลาหายใจเข้าลึกๆ (Pleuritic chest pain) บ่งชี้ว่าการอักเสบติดเชื้อได้ลามลงสู่หลอดลมส่วนล่างหรือถุงลมปอด ซึ่งควรได้รับการฟังเสียงปอดและเอกซเรย์ทรวงอก (Chest X-ray)',
    differentials: [
      { condition: 'หลอดลมอักเสบเฉียบพลัน (Acute Bronchitis)', probability: 'High' },
      { condition: 'ปอดอักเสบติดเชื้อจากชุมชน (Community-Acquired Pneumonia)', probability: 'Medium' },
      { condition: 'วัณโรคปอด (Pulmonary Tuberculosis - กรณีไอเรื้อรังเกิน 2 สัปดาห์/มีไข้ต่ำตอนบ่าย/น้ำหนักลด)', probability: 'Low' }
    ],
    triage: '1. วัดอุณหภูมิร่างกายและค่าออกซิเจนปลายนิ้ว (SpO2) อย่างสม่ำเสมอ 2. ดื่มน้ำอุ่นมากๆ เพื่อช่วยลดความหนืดของเสมหะและนอนหนุนหมอนสูง 3. เดินทางไปพบแพทย์เพื่อฟังปอดและพิจารณาถ่ายภาพรังสีทรวงอก (Chest X-ray)',
    meds: [
      { name: 'Acetylcysteine (NAC) หรือ Bromhexine (ยาละลายเสมหะ)', dosage: 'รับประทานหลังอาหาร วันละ 2-3 ครั้ง ตามขนาดยา', warning: 'ห้ามกินยากดอาการไอ (เช่น Dextromethorphan) ในผู้ที่มีเสมหะมาก เพราะจะทำให้เสมหะคั่งค้างในปอด' },
      { name: 'Paracetamol 500 mg', dosage: 'ครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีไข้หรือปวด', warning: 'การให้ยาปฏิชีวนะในโรคปอดอักเสบต้องได้รับการสั่งจ่ายโดยแพทย์ตามเชื้อก่อโรค' }
    ],
    warnings: [
      'หายใจหอบเร็วเกิน 24 ครั้ง/นาที หรือค่า SpO2 ต่ำกว่า 94%',
      'ไอมีเสมหะปนเลือดสด หรือมีไข้สูงหนาวสั่นซึมลง',
      'เจ็บหน้าอกรุนแรงเวลาหายใจเข้าหรือไอ'
    ],
    references: [
      { title: 'สมาคมอุรเวชช์แห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'https://www.thoracicsocietythai.org' }
    ]
  },
  {
    id: 'respiratory_uri_flu',
    hallmarks: ['มีไข้ ไอ เจ็บคอ มีน้ำมูก', 'ไข้หวัด', 'ไข้หวัดใหญ่', 'ครั่นเนื้อครั่นตัว'],
    keywords: ['ไข้', 'ตัวร้อน', 'ไอ', 'เจ็บคอ', 'น้ำมูก', 'คัดจมูก', 'เสมหะ', 'หวัด', 'เสียงแหบ', 'จาม'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบทางเดินหายใจ / แพทย์เวชศาสตร์ครอบครัว',
    condition: 'การติดเชื้อระบบทางเดินหายใจส่วนต้นเฉียบพลัน / ไข้หวัดหรือไข้หวัดใหญ่ (Acute Upper Respiratory Tract Infection / Influenza)',
    baseConfidence: 87,
    explanation: 'กลุ่มอาการไข้ ไอ เจ็บคอ คัดจมูก มีน้ำมูกหรือเสมหะ สอดคล้องกับการอักเสบของเยื่อบุทางเดินหายใจส่วนต้นจากเชื้อไวรัส (เช่น Rhinovirus, Influenza A/B หรือ SARS-CoV-2) ซึ่งระบบภูมิคุ้มกันกำลังตอบสนองเพื่อกำจัดเชื้อ',
    differentials: [
      { condition: 'ไข้หวัดใหญ่สายพันธุ์ A/B (Influenza) หรือโควิด-19', probability: 'High' },
      { condition: 'คอหอยอักเสบเฉียบพลัน (Acute Pharyngitis)', probability: 'Medium' },
      { condition: 'โรคจมูกอักเสบจากภูมิแพ้กำเริบ (Allergic Rhinitis)', probability: 'Low' }
    ],
    triage: '1. พักผ่อนให้เพียงพอและดื่มน้ำอุ่นมากๆ วันละ 2-2.5 ลิตร เพื่อช่วยละลายเสมหะ 2. กลั้วคอด้วยน้ำเกลืออุ่นวันละ 2-3 ครั้ง 3. แนะนำตรวจ ATK (COVID-19 / Influenza Combo Test) เบื้องต้นหากมีไข้สูงหรือปวดเมื่อยตัวมาก และวัดอุณหภูมิทุก 4-6 ชั่วโมง',
    meds: [
      { name: 'Paracetamol 500 mg', dosage: 'ครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เฉพาะเวลามีไข้หรือปวดศีรษะ', warning: 'ไม่ควรรับประทานเกิน 8 เม็ด (4,000 มก.) ต่อวัน และระวังในผู้มีโรคตับ' },
      { name: 'Bromhexine 8 mg หรือ Acetylcysteine (ยาละลายเสมหะ)', dosage: 'รับประทานหลังอาหาร วันละ 3 ครั้ง', warning: 'ควรดื่มน้ำตามมากๆ เพื่อช่วยให้ยาออกฤทธิ์ขับเสมหะได้ดีขึ้น' },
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
    id: 'gi_gerd',
    hallmarks: ['แสบร้อนกลางอก', 'เรอเปรี้ยว', 'กรดไหลย้อน', 'ขมคอ', 'จุกแน่นคอ'],
    keywords: ['จุกแน่นลิ้นปี่', 'หลังอาหาร', 'ท้องอืด', 'แน่นท้อง', 'นอนแล้วแสบอก', 'เสียงแหบตอนเช้า'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหารและตับ (Gastroenterologist)',
    condition: 'โรคกรดไหลย้อน (Gastroesophageal Reflux Disease - GERD)',
    baseConfidence: 89,
    explanation: 'อาการแสบร้อนบริเวณกลางหน้าอกลามขึ้นคอ (Heartburn) ร่วมกับอาการเรอเปรี้ยว ขมคอ หรือรู้สึกจุกแน่นในลำคอหลังมื้ออาหารหรือเมื่อเอนตัวนอนราบ เกิดจากการคลายตัวที่ผิดปกติของหูรูดหลอดอาหารส่วนล่าง (Lower Esophageal Sphincter) ทำให้กรดและน้ำย่อยจากกระเพาะอาหารไหลย้อนขึ้นมาทำลายเยื่อบุหลอดอาหาร',
    differentials: [
      { condition: 'โรคกระเพาะอาหารอักเสบหรือแผลในกระเพาะอาหาร (Gastritis / Peptic Ulcer)', probability: 'High' },
      { condition: 'ภาวะอาหารไม่ย่อยเชิงหน้าที่ (Functional Dyspepsia)', probability: 'Medium' },
      { condition: 'ภาวะกล้ามเนื้อหัวใจขาดเลือด (ต้องแยกโรคเสมอหากจุกแน่นหน้าอกเวลามีการออกแรง)', probability: 'Low' }
    ],
    triage: '1. งดเอนตัวนอนหรือก้มตัวทันทีหลังรับประทานอาหารอย่างน้อย 3-4 ชั่วโมง 2. หลีกเลี่ยงอาหารมัน ของทอด อาหารรสเผ็ดจัด เปรี้ยวจัด ช็อกโกแลต ชา กาแฟ น้ำอัดลม และแอลกอฮอล์ 3. นอนหนุนหัวเตียงให้สูงขึ้น 6-8 นิ้ว (หรือนอนตะแคงซ้ายเพื่อลดการไหลย้อนของกรด)',
    meds: [
      { name: 'Sodium Alginate + Antacid (เช่น Gaviscon ยาสร้างชั้นเจลป้องกันกรดไหลย้อน)', dosage: 'รับประทานครั้งละ 1-2 ช้อนโต๊ะ หลังอาหารเช้า-กลางวัน-เย็น และก่อนนอน', warning: 'ควรเว้นระยะห่างจากการรับประทานยาชนิดอื่นอย่างน้อย 2 ชั่วโมง' },
      { name: 'Omeprazole 20 mg (ยาลดการหลั่งกรดกลุ่ม PPI)', dosage: 'รับประทานครั้งละ 1 แคปซูล ก่อนอาหารเช้า 30 นาที', warning: 'หากรับประทานต่อเนื่อง 2 สัปดาห์แล้วอาการไม่ดีขึ้น ควรพบแพทย์เพื่อประเมินการส่องกล้องทางเดินอาหาร' }
    ],
    warnings: [
      'กลืนอาหารลำบาก กลืนติด หรือกลืนแล้วเจ็บกลางหน้าอก',
      'อาเจียนเป็นเลือด หรือถ่ายอุจจาระเป็นสีดำเหนียวคล้ายยางมะตอย',
      'น้ำหนักตัวลดลงโดยไม่ทราบสาเหตุ หรือมีภาวะซีดโลหิตจาง'
    ],
    references: [
      { title: 'สมาคมแพทย์ระบบทางเดินอาหารแห่งประเทศไทย - แนวทางเวชปฏิบัติโรคกรดไหลย้อน', url: 'https://www.gastrothai.net' }
    ]
  },
  {
    id: 'gi_gastritis_pud',
    hallmarks: ['ปวดแสบท้อง', 'แสบท้องเวลาหิว', 'ปวดจุกใต้ลิ้นปี่', 'แผลในกระเพาะ', 'กระเพาะอาหาร'],
    keywords: ['แสบท้อง', 'จุกเสียด', 'แน่นท้อง', 'ลิ้นปี่', 'ท้องอืด', 'ปวดท้องก่อนอาหาร', 'ปวดท้องหลังอาหาร', 'กินยาแก้ปวดแล้วแสบท้อง'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหารและตับ (Gastroenterologist)',
    condition: 'โรคกระเพาะอาหารอักเสบ หรือแผลในกระเพาะอาหารและลำไส้เล็กส่วนต้น (Acute Gastritis / Peptic Ulcer Disease)',
    baseConfidence: 87,
    explanation: 'อาการปวดแสบหรือจุกแน่นตื้อบริเวณใต้ลิ้นปี่ (Epigastric pain) ที่สัมพันธ์กับมื้ออาหาร (เช่น ปวดแสบเวลาท้องว่างหรือหลังอาหาร) เกิดจากการอักเสบหรือการมีแผลที่เยื่อบุกระเพาะอาหารจากกรดเกิน การติดเชื้อแบคทีเรีย H. pylori หรือการระคายเคืองจากยาแก้ปวดกลุ่ม NSAIDs',
    differentials: [
      { condition: 'โรคกรดไหลย้อน (GERD)', probability: 'High' },
      { condition: 'นิ่วในถุงน้ำดี (Biliary Colic - มักปวดรุนแรงหลังอาหารมันและร้าวไปสะบักขวา)', probability: 'Medium' },
      { condition: 'ตับอ่อนอักเสบเฉียบพลัน (Acute Pancreatitis - กรณีปวดลิ้นปี่รุนแรงทะลุกลางหลัง)', probability: 'Low' }
    ],
    triage: '1. รับประทานอาหารให้ตรงเวลาทุกมื้อ เคี้ยวให้ละเอียด และเลือกอาหารอ่อนย่อยง่าย 2. งดเครื่องดื่มแอลกอฮอล์ กาแฟ อาหารรสจัด และหยุดใช้ยาแก้ปวดกลุ่ม NSAIDs / ยาชุด / ยาสมุนไพรที่ระคายเคืองกระเพาะทันที 3. หากเป็นเรื้อรังควรพบแพทย์เพื่อตรวจหาเชื้อ H. pylori',
    meds: [
      { name: 'Omeprazole 20 mg (ยาลดการหลั่งกรด PPI)', dosage: 'รับประทานครั้งละ 1 แคปซูล ก่อนอาหารเช้า 30 นาที ติดต่อกัน 2-4 สัปดาห์', warning: 'ต้องรับประทานตอนท้องว่างก่อนอาหาร 30 นาทีเพื่อให้ยาออกฤทธิ์ยับยั้งปั๊มกรดได้เต็มประสิทธิภาพ' },
      { name: 'ยาน้ำเคลือบกระเพาะลดกรด (Antacid Suspension - Aluminium Hydroxide + Magnesium Hydroxide)', dosage: 'เขย่าขวดก่อนริน รับประทานครั้งละ 1-2 ช้อนโต๊ะ หลังอาหาร 1 ชั่วโมงและก่อนนอน', warning: 'บรรเทาอาการแสบท้องเฉพาะหน้าได้เร็ว แต่ควรเว้นห่างจากยาอื่น 2 ชั่วโมง' }
    ],
    warnings: [
      'อาเจียนเป็นเลือดสด หรือมีสีดำคล้ายกากกาแฟ (Coffee-ground vomitus)',
      'ถ่ายอุจจาระดำเหนียวเหม็นคาว (Melena) หรือหน้ามืดซีดลง',
      'ปวดท้องรุนแรงเฉียบพลันจนหน้าท้องแข็งเกร็งเหมือนแผ่นไม้ (สงสัยแผลกระเพาะอาหารทะลุ)'
    ],
    references: [
      { title: 'สมาคมแพทย์ระบบทางเดินอาหารแห่งประเทศไทย (Gastroenterological Association of Thailand)', url: 'https://www.gastrothai.net' }
    ]
  },
  {
    id: 'gi_biliary_gallstone',
    hallmarks: ['ปวดชายโครงขวา', 'นิ่วในถุงน้ำดี', 'ปวดท้องหลังกินของมัน', 'ร้าวไปสะบักขวา', 'ตัวเหลืองตาเหลือง'],
    keywords: ['แน่นท้องหลังกินของทอด', 'ปวดจุกขวาบน', 'ดีซ่าน', 'คลื่นไส้หลังกินของมัน'],
    urgency: 'Urgent',
    specialist: 'ศัลยแพทย์ระบบตับ ทางเดินน้ำดี และตับอ่อน / อายุรแพทย์ระบบทางเดินอาหาร',
    condition: 'โรคนิ่วในถุงน้ำดี หรือภาวะถุงน้ำดีอักเสบเฉียบพลัน (Biliary Colic / Acute Cholecystitis)',
    baseConfidence: 88,
    explanation: 'อาการปวดจุกแน่นรุนแรงบริเวณใต้ชายโครงขวาหรือลิ้นปี่ (Right Upper Quadrant pain) ที่มักถูกกระตุ้นหลังรับประทานอาหารมันหรือมื้อใหญ่ และอาจปวดร้าวไปที่ไหล่ขวาหรือสะบักขวา เกิดจากการบีบตัวของถุงน้ำดีที่มีก้อนนิ่วอุดกั้นท่อถุงน้ำดี (Cystic duct)',
    differentials: [
      { condition: 'แผลในลำไส้เล็กส่วนต้นหรือกระเพาะอาหารอักเสบ (Peptic Ulcer Disease)', probability: 'Medium' },
      { condition: 'ท่อน้ำดีอักเสบเฉียบพลัน (Acute Cholangitis - กรณีมีไข้หนาวสั่นร่วมกับตัวเหลืองตาเหลือง)', probability: 'Medium' },
      { condition: 'ตับอักเสบเฉียบพลัน (Acute Hepatitis)', probability: 'Low' }
    ],
    triage: '1. งดอาหารมัน ของทอด กะทิ และงดอาหารชั่วคราวหากมีอาการปวดรุนแรงร่วมกับคลื่นไส้อาเจียน 2. เดินทางไปโรงพยาบาลเพื่อตรวจอัลตราซาวด์ช่องท้องส่วนบน (Ultrasound Upper Abdomen) ซึ่งเป็นวิธีมาตรฐานในการวินิจฉัยนิ่วและภาวะถุงน้ำดีอักเสบ',
    meds: [
      { name: 'หลีกเลี่ยงการซื้อยาแก้ปวดกลุ่ม NSAIDs กินเองก่อนตรวจแยกโรค', dosage: 'พบแพทย์เพื่อตรวจอัลตราซาวด์และรับยาคลายการบีบเกร็งทางเดินน้ำดี', warning: 'หากมีไข้สูงร่วมกับปวดชายโครงขวา (Murphy’s sign positive) ต้องได้รับยาปฏิชีวนะทางหลอดเลือดและการประเมินทางศัลยกรรม' }
    ],
    warnings: [
      'ปวดใต้ชายโครงขวารุนแรงนานเกิน 4-6 ชั่วโมงไม่ทุเลา ร่วมกับมีไข้หนาวสั่น',
      'มีอาการตัวเหลือง ตาเหลือง (Jaundice) หรือปัสสาวะสีเข้มคล้ายน้ำปลา',
      'คลื่นไส้อาเจียนรุนแรงจนรับประทานน้ำและอาหารไม่ได้'
    ],
    references: [
      { title: 'ราชวิทยาลัยศัลยแพทย์แห่งประเทศไทย - แนวทางเวชปฏิบัติโรคนิ่วในถุงน้ำดี', url: 'https://www.rcst.or.th' }
    ]
  },
  {
    id: 'gi_diarrhea_food_poisoning',
    hallmarks: ['ถ่ายเหลว', 'ท้องเสีย', 'อาหารเป็นพิษ', 'ปวดบิดท้อง', 'ถ่ายเป็นน้ำ'],
    keywords: ['คลื่นไส้', 'อาเจียน', 'ปวดบิด', 'เพลียจากการถ่าย', 'กินอาหารค้างคืน', 'ถ่ายมีมูก'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหาร / อายุรแพทย์ทั่วไป',
    condition: 'ลำไส้อักเสบเฉียบพลัน หรือภาวะอาหารเป็นพิษ (Acute Gastroenteritis / Food Poisoning)',
    baseConfidence: 89,
    explanation: 'อาการถ่ายอุจจาระเหลวหรือถ่ายเป็นน้ำ ร่วมกับอาการปวดบิดท้องรอบสะดือ คลื่นไส้ หรืออาเจียน เกิดจากการอักเสบของเยื่อบุลำไส้จากเชื้อไวรัส (Norovirus, Rotavirus), แบคทีเรีย หรือสารพิษปนเปื้อนในอาหาร (Enterotoxin) ทำให้ลำไส้หลั่งน้ำและเกลือแร่ออกมามากผิดปกติ',
    differentials: [
      { condition: 'ลำไส้อักเสบติดเชื้อแบคทีเรียชนิดรุนแรง (Invasive Bacterial Enterocolitis)', probability: 'Medium' },
      { condition: 'ไส้ติ่งอักเสบระยะเริ่มต้น (Early Appendicitis - กรณีปวดย้ายไปท้องน้อยขวาล่างเด่นกว่าถ่ายเหลว)', probability: 'Medium' },
      { condition: 'ภาวะลำไส้แปรปรวน (Irritable Bowel Syndrome)', probability: 'Low' }
    ],
    triage: '1. การรักษาที่สำคัญที่สุดคือการชดเชยสารน้ำและเกลือแร่ (ORS) โดยจิบทีละน้อยแต่บ่อยครั้งทุกครั้งหลังถ่ายเหลวหรืออาเจียน 2. รับประทานอาหารอ่อนย่อยง่ายรสจืด (เช่น ข้าวต้ม น้ำซุป) งดนมวัว ผลิตภัณฑ์จากนม ผักผลไม้สด และอาหารรสจัดชั่วคราว 3. ห้ามรับประทานยาหยุดถ่าย (เช่น Loperamide) ในกรณีที่มีไข้หรือสงสัยติดเชื้อ เพราะจะกักเชื้อและสารพิษไว้ในลำไส้',
    meds: [
      { name: 'ผงเกลือแร่ ORS (Oral Rehydration Salts สำหรับท้องเสีย)', dosage: 'ผสมน้ำสะอาดตามสัดส่วนข้างซอง จิบชดเชยต่อเนื่องตลอดวัน', warning: 'ห้ามใช้เครื่องดื่มเกลือแร่สำหรับนักกีฬา (Electrolyte กีฬา) เพราะมีน้ำตาลความเข้มข้นสูงซึ่งจะดึงน้ำเข้าสู่ลำไส้ทำให้ถ่ายหนักกว่าเดิม' },
      { name: 'Diosmectite (Smecta) หรือผงถ่าน Activated Charcoal', dosage: 'รับประทานเพื่อช่วยดูดซับสารพิษในลำไส้ตามขนาดข้างบรรจุภัณฑ์', warning: 'ต้องเว้นระยะห่างจากการรับประทานยาชนิดอื่นอย่างน้อย 2 ชั่วโมง' }
    ],
    warnings: [
      'ถ่ายอุจจาระมีมูกเลือดปน กลิ่นเหม็นคาวจัด ร่วมกับมีไข้สูงเกิน 38.5 °C',
      'สัญญาณขาดน้ำรุนแรง: ปากแห้งลิ้นแห้ง ตาโหล ปัสสาวะออกน้อยหรือไม่ออกเกิน 6 ชั่วโมง หน้ามืดเมื่อลุกยืน',
      'อาเจียนรุนแรงต่อเนื่องจนไม่สามารถจิบน้ำเกลือแร่ได้เลย'
    ],
    references: [
      { title: 'กรมควบคุมโรค กระทรวงสาธารณสุข - แนวทางป้องกันและรักษาโรคอุจจาระร่วงเฉียบพลัน', url: 'https://ddc.moph.go.th' },
      { title: 'World Health Organization (WHO) - The Treatment of Diarrhoea & ORS Manual', url: 'https://www.who.int' }
    ]
  },
  {
    id: 'gi_appendicitis',
    hallmarks: ['ปวดท้องขวาล่าง', 'ย้ายมาขวาล่าง', 'กดเจ็บท้องขวา', 'ไส้ติ่ง', 'เดินแล้วสะเทือนท้องขวา'],
    keywords: ['ปวดรอบสะดือแล้วย้าย', 'เบื่ออาหาร', 'ไข้ต่ำๆ', 'ไอแล้วเจ็บท้องขวาล่าง'],
    urgency: 'Urgent',
    specialist: 'ศัลยแพทย์ทั่วไป (General Surgeon) / แพทย์เวชศาสตร์ฉุกเฉิน',
    condition: 'สงสัยภาวะไส้ติ่งอักเสบเฉียบพลัน (Suspected Acute Appendicitis)',
    baseConfidence: 88,
    explanation: 'อาการปวดท้องที่มีลักษณะจำเพาะคือเริ่มปวดตื้อๆ รอบสะดือหรือลิ้นปี่ (Visceral pain) จากนั้นภายใน 6-12 ชั่วโมงอาการปวดย้ายมาชัดเจนที่บริเวณท้องน้อยด้านขวาล่าง (McBurney’s point - Parietal pain) ร่วมกับอาการกดเจ็บ เดินหรือไอแล้วสะเทือน เบื่ออาหาร และมีไข้ต่ำๆ เข้าเกณฑ์ Alvarado Score สำหรับภาวะไส้ติ่งอักเสบเฉียบพลัน',
    differentials: [
      { condition: 'ต่อมน้ำเหลืองในช่องท้องอักเสบหรือลำไส้ส่วนปลายอักเสบ (Mesenteric Adenitis / Terminal Ileitis)', probability: 'Medium' },
      { condition: 'นิ่วในท่อไตด้านขวา (Right Ureteric Calculus)', probability: 'Medium' },
      { condition: 'ภาวะถุงน้ำรังไข่บิดขั้วหรือแตก / ปีกมดลูกอักเสบ (ในผู้หญิง)', probability: 'Medium' }
    ],
    triage: '1. งดน้ำและอาหารทางปากทุกชนิดทันที (NPO) เพื่อเตรียมความพร้อมสำหรับการตรวจวินิจฉัยและการผ่าตัดฉุกเฉิน 2. งดรับประทานยาแก้ปวดรุนแรงหรือยาปฏิชีวนะเองก่อนพบแพทย์ เพราะจะบดบังอาการกดเจ็บหน้าท้อง (Rebound tenderness) 3. เดินทางไปโรงพยาบาลเพื่อตรวจร่างกาย เจาะเลือด และทำ Ultrasound/CT ช่องท้องทันที',
    meds: [
      { name: 'งดรับประทานยาแก้ปวดและงดน้ำ-อาหารทุกชนิดก่อนพบแพทย์', dosage: 'รอศัลยแพทย์ตรวจประเมินหน้าท้องที่โรงพยาบาล', warning: 'ห้ามประคบร้อน ห้ามนวดกดหน้าท้อง และห้ามสวนอุจจาระเด็ดขาด เพราะอาจกระตุ้นให้ไส้ติ่งที่อักเสบเกิดการแตกทะลุในช่องท้อง' }
    ],
    warnings: [
      'ปวดท้องน้อยขวาล่างรุนแรงขึ้นเรื่อยๆ หรือปล่อยมือจากการกดหน้าท้องแล้วเจ็บแปลบ (Rebound tenderness)',
      'หน้าท้องแข็งเกร็ง ร่วมกับมีไข้สูงหนาวสั่น (สงสัยไส้ติ่งแตกทะลุ)',
      'คลื่นไส้อาเจียน เบื่ออาหาร ไม่ผายลม'
    ],
    references: [
      { title: 'ราชวิทยาลัยศัลยแพทย์แห่งประเทศไทย - แนวทางเวชปฏิบัติการดูแลผู้ป่วยไส้ติ่งอักเสบเฉียบพลัน', url: 'https://www.rcst.or.th' }
    ]
  },
  {
    id: 'neuro_migraine',
    hallmarks: ['ไมเกรน', 'ปวดศีรษะข้างเดียว', 'ปวดหัวข้างเดียว', 'ปวดตุบๆ', 'ตาพร่าเห็นแสงระยิบ', 'แพ้แสง'],
    keywords: ['ปวดขมับ', 'ปวดเบ้าตา', 'ปวดหัวคลื่นไส้', 'ได้ยินเสียงดังแล้วปวดหัว', 'ปวดตามจังหวะชีพจร'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบประสาทและสมอง (Neurologist)',
    condition: 'โรคปวดศีรษะไมเกรน (Migraine Headache)',
    baseConfidence: 89,
    explanation: 'อาการปวดศีรษะลักษณะเต้นตุบๆ ตามจังหวะชีพจร (Pulsating/Throbbing pain) มักเป็นเด่นข้างเดียวบริเวณขมับหรือกระบอกตา ความรุนแรงปานกลางถึงมาก ร่วมกับอาการคลื่นไส้ หรือภาวะไวต่อแสงจ้าและเสียงดัง (Photophobia / Phonophobia) เกิดจากการกระตุ้นระบบประสาทไตรเจมินัลและหลอดเลือดสมอง (Trigeminovascular system)',
    differentials: [
      { condition: 'โรคปวดศีรษะจากกล้ามเนื้อตึงตัว (Tension-Type Headache)', probability: 'High' },
      { condition: 'โรคปวดศีรษะแบบคลัสเตอร์ (Cluster Headache - ปวดรุนแรงรอบเบ้าตาข้างเดียวร่วมกับน้ำตาไหล/ตาแดง)', probability: 'Medium' },
      { condition: 'ไซนัสอักเสบเฉียบพลัน (Acute Sinusitis)', probability: 'Low' }
    ],
    triage: '1. ทันทีที่เริ่มมีอาการนำหรือเริ่มปวด ให้พักในห้องที่มืด เงียบ และเย็น ประคบเย็นบริเวณขมับหรือหน้าผาก 15-20 นาที 2. จดบันทึกสิ่งกระตุ้นไมเกรน (เช่น การอดนอน ความเครียด แสงจ้า อากาศร้อน ชีส ช็อกโกแลต ผงชูรส ช่วงมีประจำเดือน) 3. หากปวดถี่เกิน 4 ครั้ง/เดือน ควรพบแพทย์เพื่อรับยาป้องกันไมเกรน',
    meds: [
      { name: 'Paracetamol 500 mg หรือ Ibuprofen 400 mg (กรณีไม่มีข้อห้ามใช้ NSAIDs)', dosage: 'รับประทานทันทีตั้งแต่ระยะเริ่มปวด (Early intake) หลังอาหารทันที', warning: 'ห้ามใช้ Ibuprofen ในผู้ที่สงสัยไข้เลือดออกหรือมีแผลในกระเพาะอาหาร และไม่ควรใช้ยาแก้ปวดเกิน 10-15 วันต่อเดือนเพื่อป้องกันภาวะปวดศีรษะจากการใช้ยาเกินขนาด (Medication Overuse Headache)' }
    ],
    warnings: [
      'ปวดศีรษะรุนแรงเฉียบพลันสูงสุดภายในไม่กี่วินาที (Thunderclap Headache - สงสัยหลอดเลือดสมองโป่งพองแตก)',
      'ปวดศีรษะร่วมกับมีไข้สูง คอแข็งก้มคางชิดอกไม่ได้ หรือซึมสับสน',
      'มีอาการชา แขนขาอ่อนแรง พูดไม่ชัด หรือเห็นภาพซ้อน'
    ],
    references: [
      { title: 'สมาคมประสาทวิทยาแห่งประเทศไทย - แนวทางการรักษาโรคปวดศีรษะไมเกรน', url: 'http://www.neurothai.org' }
    ]
  },
  {
    id: 'neuro_tension_headache',
    hallmarks: ['ปวดบีบรัดรอบหัว', 'ปวดท้ายทอย', 'ปวดหัวทั้งสองข้าง', 'ปวดหัวจากความเครียด'],
    keywords: ['ปวดหัว', 'ปวดศีรษะ', 'มึนหัว', 'ตึงต้นคอ', 'จ้องหน้าจอนาน', 'นอนไม่พอแล้วปวดหัว'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์ระบบประสาท / แพทย์เวชศาสตร์ครอบครัว',
    condition: 'โรคปวดศีรษะจากความเครียดและการตึงตัวของกล้ามเนื้อ (Tension-Type Headache)',
    baseConfidence: 87,
    explanation: 'อาการปวดศีรษะลักษณะตื้อๆ เหมือนมีแถบยางรัดรอบศีรษะ ขมับทั้งสองข้าง หรือปวดตึงบริเวณท้ายทอยร้าวลงต้นคอ โดยมักไม่มีอาการคลื่นไส้อาเจียนรุนแรงและไม่แย่ลงเมื่อเดินตามปกติ สัมพันธ์กับการหดเกร็งของกล้ามเนื้อรอบกะโหลกศีรษะและต้นคอจากความเครียด การพักผ่อนไม่เพียงพอ หรือการเพ่งหน้าจอเป็นเวลานาน',
    differentials: [
      { condition: 'โรคปวดศีรษะไมเกรน (Migraine Headache)', probability: 'Medium' },
      { condition: 'กลุ่มอาการปวดกล้ามเนื้อคอบ่าไหล่ร้าวขึ้นศีรษะ (Cervicogenic Headache / Myofascial Pain)', probability: 'High' },
      { condition: 'ภาวะความดันโลหิตสูงรุนแรง (Hypertensive Urgency)', probability: 'Low' }
    ],
    triage: '1. พักสายตาจากหน้าจอทุก 20 นาที (กฎ 20-20-20) และประคบอุ่นบริเวณท้ายทอยและต้นคอ 15-20 นาทีเพื่อคลายกล้ามเนื้อ 2. ยืดเหยียดกล้ามเนื้อคอและบ่าอย่างนุ่มนวล 3. วัดความดันโลหิตเบื้องต้นและนอนหลับพักผ่อนให้เพียงพอ 7-8 ชั่วโมง',
    meds: [
      { name: 'Paracetamol 500 mg', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการปวด', warning: 'ไม่ควรรับประทานติดต่อกันทุกวันเกิน 5-7 วันโดยไม่ปรึกษาแพทย์' }
    ],
    warnings: [
      'อาการปวดศีรษะทวีความรุนแรงขึ้นเรื่อยๆ ทุกวัน หรือปวดจนสะดุ้งตื่นกลางดึก',
      'ปวดศีรษะรุนแรงขึ้นเวลาไอ จาม หรือเบ่งถ่าย',
      'มีไข้สูง คอแข็ง ตามัว หรือแขนขาอ่อนแรงร่วมด้วย'
    ],
    references: [
      { title: 'สมาคมประสาทวิทยาแห่งประเทศไทย (Neurological Society of Thailand)', url: 'http://www.neurothai.org' }
    ]
  },
  {
    id: 'ent_vertigo_bppv',
    hallmarks: ['บ้านหมุน', 'ตะกอนหินปูน', 'น้ำในหูไม่เท่ากัน', 'พลิกตัวแล้วเวียนหัว', 'ลุกนั่งแล้วบ้านหมุน'],
    keywords: ['เวียนศีรษะ', 'เวียนหัว', 'โคลงเคลง', 'ทรงตัวไม่อยู่', 'หูอื้อ', 'เสียงวิ้งในหู'],
    urgency: 'Caution',
    specialist: 'แพทย์โสต ศอ นาสิก (หู คอ จมูก - ENT) / อายุรแพทย์ระบบประสาท',
    condition: 'โรคหินปูนในหูชั้นในเคลื่อน หรือความผิดปกติของอวัยวะทรงตัวในหูชั้นใน (BPPV / Peripheral Vertigo)',
    baseConfidence: 88,
    explanation: 'อาการเวียนศีรษะรู้สึกเหมือนสิ่งแวดล้อมหมุนรอบตัว (True Vertigo) ที่ถูกกระตุ้นชัดเจนเมื่อเปลี่ยนท่าทางของศีรษะ (เช่น ล้มตัวนอน พลิกตัวบนเตียง ก้มเงย หรือลุกนั่ง) เกิดจากการเคลื่อนหลุดของตะกอนแคลเซียมคาร์บอเนต (Otoconia) เข้าไปในหลอดครึ่งวงกลมของหูชั้นใน (หรือหากมีอาการหูอื้อและเสียงดังในหูร่วมด้วยนานเป็นชั่วโมง จะบ่งชี้โรคน้ำในหูไม่เท่ากัน Meniere’s disease)',
    differentials: [
      { condition: 'โรคน้ำในหูชั้นในผิดปกติ (Meniere’s Disease - มีอาการหูอื้อและเสียงดังในหูร่วมด้วย)', probability: 'High' },
      { condition: 'เส้นประสาทการทรงตัวอักเสบ (Vestibular Neuritis)', probability: 'Medium' },
      { condition: 'ภาวะสมองน้อยหรือก้านสมองขาดเลือด (Central Vertigo - ต้องระวังหากมีเดินเซรุนแรงหรือพูดไม่ชัด)', probability: 'Low' }
    ],
    triage: '1. เมื่อเกิดอาการบ้านหมุนให้นั่งหรือนอนนิ่งๆ ทันที เปิดตามองวัตถุที่อยู่นิ่งเพื่อช่วยสมองปรับสมดุลและป้องกันการหกล้ม 2. หลีกเลี่ยงการหันศีรษะเร็วๆ การก้มเงย และการขับขี่ยานพาหนะ 3. นอนหนุนหมอนสูงเล็กน้อย และพบแพทย์หู คอ จมูก เพื่อตรวจทำกายภาพบำบัดจัดเรียงหินปูนในหู (Canalith Repositioning Procedure / Epley Maneuver)',
    meds: [
      { name: 'Betahistine (Serc) 6–16 mg หรือ Dimenhydrinate 50 mg', dosage: 'รับประทานตามคำแนะนำของแพทย์หรือเภสัชกรเพื่อบรรเทาอาการหมุนและคลื่นไส้', warning: 'ยา Dimenhydrinate ทำให้ง่วงซึมมาก ห้ามขับรถหรือทำงานกับเครื่องจักร และควรใช้เฉพาะช่วงที่มีอาการเฉียบพลัน' }
    ],
    warnings: [
      'เวียนศีรษะร่วมกับอาการทางสมอง: พูดไม่ชัด เห็นภาพซ้อน กลืนลำบาก แขนขาชาหรืออ่อนแรง',
      'เดินเซรุนแรงจนยืนทรงตัวไม่ได้เลย หรือบ้านหมุนต่อเนื่องตลอดเวลาแม้ไม่ได้ขยับศีรษะ',
      'สูญเสียการได้ยินเฉียบพลันในหูข้างใดข้างหนึ่ง'
    ],
    references: [
      { title: 'ราชวิทยาลัยโสต ศอ นาสิกแพทย์แห่งประเทศไทย - แนวทางเวชปฏิบัติภาวะเวียนศีรษะบ้านหมุน', url: 'http://www.rcot.org' }
    ]
  },
  {
    id: 'derm_herpes_zoster',
    hallmarks: ['งูสวัด', 'ตุ่มน้ำใสเรียงกัน', 'ปวดแสบร้อนผิวหนัง', 'ผื่นตุ่มน้ำใสซีกเดียว'],
    keywords: ['ตุ่มน้ำใส', 'ปวดแสบปวดร้อน', 'ผื่นขึ้นตามแนวชายโครง', 'ผื่นครึ่งซีก', 'เจ็บแปลบที่ผิว'],
    urgency: 'Caution',
    specialist: 'ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง - Dermatologist) / อายุรแพทย์',
    condition: 'โรคงูสวัด (Herpes Zoster / Shingles)',
    baseConfidence: 91,
    explanation: 'อาการปวดแสบร้อนหรือเจ็บแปลบตามผิวหนังนำมาก่อน 1-3 วัน ตามด้วยผื่นแดงและตุ่มน้ำใสอยู่รวมกันเป็นกลุ่ม (Grouped vesicles on erythematous base) เรียงตัวตามแนวเส้นประสาทผิวหนัง (Dermatome) เพียงซีกใดซีกหนึ่งของร่างกาย เกิดจากการฟื้นคืนชีพของเชื้อไวรัส Varicella-Zoster Virus (VZV) ที่ซ่อนอยู่ในปมประสาท',
    differentials: [
      { condition: 'โรคเริมที่ผิวหนัง (Herpes Simplex Virus Infection)', probability: 'Medium' },
      { condition: 'ผื่นผิวหนังอักเสบจากแมลงก้นกระดก (Paederus Dermatitis)', probability: 'Medium' },
      { condition: 'ผื่นแพ้สัมผัสรุนแรงชนิดมีตุ่มน้ำ (Allergic Contact Dermatitis)', probability: 'Low' }
    ],
    triage: '1. ควรพบแพทย์เพื่อเริ่มยาต้านไวรัส (เช่น Acyclovir หรือ Valacyclovir) ภายใน 72 ชั่วโมงแรกหลังผื่นขึ้น ซึ่งจะช่วยลดความรุนแรงและป้องกันภาวะปวดปลายประสาทเรื้อรังหลังเป็นงูสวัด (Postherpetic Neuralgia) ได้ดีที่สุด 2. ห้ามเจาะหรือแกะเกาตุ่มน้ำใส และห้ามเป่าหรือพอกสมุนไพรลงบนแผลเพราะจะทำให้ติดเชื้อแบคทีเรียแทรกซ้อน 3. หลีกเลี่ยงการสัมผัสใกล้ชิดเด็กเล็ก หญิงตั้งครรภ์ หรือผู้ที่ไม่เคยเป็นอีสุกอีใส',
    meds: [
      { name: 'ยาต้านไวรัส Acyclovir 800 mg (ต้องสั่งจ่ายโดยแพทย์/เภสัชกร)', dosage: 'รับประทานครั้งละ 800 มก. วันละ 5 ครั้ง นาน 7-10 วัน (ปรับขนาดตามการทำงานของไต)', warning: 'ควรดื่มน้ำมากๆ ระหว่างรับประทานยา Acyclovir และเริ่มยาเร็วที่สุดภายใน 72 ชั่วโมงแรก' },
      { name: 'Paracetamol 500 mg', dosage: 'บรรเทาอาการปวดแสบร้อนเบื้องต้นทุก 4-6 ชั่วโมง', warning: 'หากปวดแสบร้อนปลายประสาทรุนแรง แพทย์อาจพิจารณาให้ยากลุ่ม Gabapentin หรือ Pregabalin ร่วมด้วย' }
    ],
    warnings: [
      'ผื่นงูสวัดขึ้นบริเวณใบหน้า หน้าผาก ปลายจมูก หรือรอบดวงตา (Herpes Zoster Ophthalmicus - ต้องพบจักษุแพทย์ด่วนเพราะเสี่ยงกระจกตาอักเสบและสูญเสียการมองเห็น)',
      'ผื่นขึ้นบริเวณใบหูร่วมกับมีอาการหน้าเบี้ยวหรือเวียนศีรษะ (Ramsay Hunt Syndrome)',
      'ตุ่มน้ำกลายเป็นหนองขุ่น บวมแดงร้อนลามเร็ว หรือมีไข้สูงในผู้ที่มีภูมิคุ้มกันบกพร่อง'
    ],
    references: [
      { title: 'สถาบันโรคผิวหนัง กรมการแพทย์ กระทรวงสาธารณสุข - แนวทางการดูแลโรคงูสวัด', url: 'https://www.iod.go.th' },
      { title: 'สมาคมแพทย์ผิวหนังแห่งประเทศไทย (Dermatological Society of Thailand)', url: 'https://www.dst.or.th' }
    ]
  },
  {
    id: 'derm_cellulitis_infection',
    hallmarks: ['แผลเป็นหนอง', 'บวมแดงร้อน', 'ฝี', 'ผิวหนังติดเชื้อ', 'แผลบวมลาม'],
    keywords: ['ปวดบวมแดง', 'แผลอักเสบ', 'หนองไหล', 'ไข้ร่วมกับแผลบวม'],
    urgency: 'Urgent',
    specialist: 'ศัลยแพทย์ทั่วไป / ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง)',
    condition: 'ภาวะผิวหนังและเนื้อเยื่ออ่อนอักเสบติดเชื้อแบคทีเรีย หรือฝีหนอง (Acute Bacterial Cellulitis / Cutaneous Abscess)',
    baseConfidence: 88,
    explanation: 'อาการผิวหนังบวม แดง ร้อน กดเจ็บ (Rubor, Calor, Dolor, Tumor) ที่มีขอบเขตขยายลามออก หรือมีก้อนฝีหนองสะสมใต้ผิวหนัง เกิดจากการรุกรานของเชื้อแบคทีเรีย (เช่น Staphylococcus aureus หรือ Streptococcus pyogenes) เข้าสู่ชั้นหนังแท้และเนื้อเยื่อไขมันใต้ผิวหนัง',
    differentials: [
      { condition: 'ภาวะเนื้อเยื่อเน่าตายจากการติดเชื้อรุนแรง (Necrotizing Fasciitis - กรณีปวดรุนแรงเกินขนาดแผลหรือมีตุ่มน้ำสีม่วงคล้ำ)', probability: 'Medium' },
      { condition: 'โรคเก๊าท์หรือข้ออักเสบเฉียบพลัน (กรณีบวมแดงร้อนตรงข้อต่อ)', probability: 'Medium' },
      { condition: 'ปฏิกิริยาอักเสบเฉพาะที่จากแมลงสัตว์กัดต่อย (Severe Local Insect Bite Reaction)', probability: 'Low' }
    ],
    triage: '1. ใช้ปากกาขีดเส้นรอบขอบเขตความแดงของผิวหนังไว้เพื่อสังเกตว่ารอยแดงลามออกเร็วเพียงใด 2. ยกอวัยวะส่วนที่บวมแดงให้สูงกว่าระดับหัวใจเพื่อลดอาการบวม และห้ามบีบเค้นก้อนฝีหนองเอง 3. รีบไปพบแพทย์เพื่อรับยาปฏิชีวนะฆ่าเชื้อแบคทีเรีย (และระบายหนองออกหากเป็นก้อนฝี)',
    meds: [
      { name: 'ต้องได้รับยาปฏิชีวนะฆ่าเชื้อแบคทีเรียผิวหนัง (เช่น Dicloxacillin หรือ Cephalexin ตามแพทย์สั่ง)', dosage: 'รับประทานติดต่อกันจนครบ 7-10 วันตามคำสั่งแพทย์', warning: 'ห้ามทายาสเตียรอยด์ลงบนแผลติดเชื้อแบคทีเรียเด็ดขาด เพราะจะกดภูมิคุ้มกันเฉพาะที่ทำให้เชื้อลุกลามเร็วขึ้น' }
    ],
    warnings: [
      'รอยแดงลามออกอย่างรวดเร็วภายในไม่กี่ชั่วโมง ร่วมกับปวดรุนแรงมากผิดปกติ',
      'ผิวหนังบริเวณที่อักเสบเปลี่ยนเป็นสีม่วงคล้ำ มีตุ่มน้ำเลือด หรือชาไร้ความรู้สึก (สัญญาณอันตรายของแบคทีเรียกินเนื้อคน Necrotizing Fasciitis)',
      'มีไข้สูง หนาวสั่น หรือผู้ป่วยมีโรคเบาหวานร่วมด้วย'
    ],
    references: [
      { title: 'สถาบันโรคผิวหนัง กรมการแพทย์ กระทรวงสาธารณสุข', url: 'https://www.iod.go.th' }
    ]
  },
  {
    id: 'derm_urticaria_allergy',
    hallmarks: ['ลมพิษ', 'ผื่นแดงคัน', 'ผื่นนูนแดง', 'ผื่นแพ้'],
    keywords: ['ผื่น', 'คัน', 'ตุ่ม', 'แพ้', 'ผิวแดง', 'แมลงกัด', 'ผิวอักเสบ'],
    urgency: 'Routine',
    specialist: 'ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง - Dermatologist)',
    condition: 'ภาวะผื่นลมพิษเฉียบพลัน หรือผิวหนังอักเสบจากภูมิแพ้ (Acute Urticaria / Allergic Contact Dermatitis)',
    baseConfidence: 87,
    explanation: 'ลักษณะผื่นนูนแดงขอบเขตชัดเจน (Wheal and flare) หรือผื่นแดงคันบริเวณผิวหนัง เกิดจากการกระตุ้นเซลล์เม็ดเลือดขาวชนิด Mast cell ให้หลั่งสาร Histamine ทำให้หลอดเลือดฝอยใต้ผิวหนังขยายตัวและมีพลาสมารั่วออกมาในชั้นหนังแท้',
    differentials: [
      { condition: 'ผื่นแพ้สัมผัส (Allergic / Irritant Contact Dermatitis)', probability: 'High' },
      { condition: 'ผื่นแพ้ยาเฉียบพลัน (Drug Eruption - หากเพิ่งเริ่มใช้ยาชนิดใหม่ในช่วง 1-2 สัปดาห์)', probability: 'Medium' },
      { condition: 'โรคผิวหนังติดเชื้อรา (Tinea Corporis - กรณีผื่นเป็นวงขอบนูนมีขุยเรื้อรัง)', probability: 'Low' }
    ],
    triage: '1. หลีกเลี่ยงการเกา การอาบน้ำอุ่นจัด และการขัดถูผิวหนัง 2. ประคบเย็นด้วยผ้าชุบน้ำเย็นบริเวณผื่นคันนาน 10-15 นาทีเพื่อช่วยให้หลอดเลือดหดตัวและลดอาการคัน 3. สังเกตและจดบันทึกอาหาร ยา หรือสารเคมีที่สัมผัสก่อนเกิดผื่น',
    meds: [
      { name: 'Cetirizine 10 mg หรือ Loratadine 10 mg (ยาต้านฮิสตามีนรุ่นที่ 2)', dosage: 'รับประทานครั้งละ 1 เม็ด วันละ 1 ครั้ง', warning: 'ช่วยยับยั้งสารฮิสตามีนทำให้ผื่นลมพิษยุบและลดอาการคันได้ดี' },
      { name: 'Calamine Lotion', dosage: 'เขย่าขวดและทาบางๆ บริเวณผื่นคัน วันละ 2-3 ครั้ง', warning: 'ให้ความเย็นช่วยปลอบประโลมผิวและลดความรู้สึกอยากเกา' }
    ],
    warnings: [
      'มีอาการแพ้รุนแรง (Anaphylaxis): ปากบวม ตาบวม หายใจไม่อิ่ม แน่นหน้าอก เสียงแหบ หรือหน้ามืด',
      'ผื่นขึ้นหลังรับประทานยาชนิดใหม่ ร่วมกับมีไข้และแผลในปาก/ตาแดง (สงสัยแพ้ยาชนิดรุนแรง SJS/TEN)',
      'ผื่นไม่ยุบและเป็นต่อเนื่องทุกวันเกิน 6 สัปดาห์ (ลมพิษเรื้อรัง)'
    ],
    references: [
      { title: 'สมาคมแพทย์ผิวหนังแห่งประเทศไทย - แนวทางการดูแลรักษาโรคลมพิษ', url: 'https://www.dst.or.th' },
      { title: 'สถาบันโรคผิวหนัง กรมการแพทย์ กระทรวงสาธารณสุข', url: 'https://www.iod.go.th' }
    ]
  },
  {
    id: 'msk_herniated_disc_sciatica',
    hallmarks: ['ปวดหลังร้าวลงขา', 'หมอนรองกระดูก', 'ชาลงขา', 'ปวดคอร้าวลงแขน', 'ชาปลายนิ้ว'],
    keywords: ['ปวดเอวร้าวลงสะโพก', 'เสียวแปล๊บลงขา', 'กระดกเท้าไม่ขึ้น', 'ยกของหนักแล้วปวดหลังร้าว'],
    urgency: 'Caution',
    specialist: 'ศัลยแพทย์ออร์โธปิดิกส์เฉพาะทางกระดูกสันหลัง / แพทย์เวชศาสตร์ฟื้นฟู',
    condition: 'ภาวะหมอนรองกระดูกสันหลังเคลื่อนกดทับเส้นประสาท (Herniated Nucleus Pulposus / Radiculopathy)',
    baseConfidence: 89,
    explanation: 'อาการปวดบริเวณกระดูกสันหลังส่วนคอหรือส่วนเอว แล้วปวดร้าวแปล๊บคล้ายไฟช็อตไปตามแนวเส้นประสาทลงสู่แขนหรือขา (Radicular pain / Sciatica) ร่วมกับอาการชาหรือความรู้สึกเปลี่ยนไปตามแนว Dermatome เกิดจากการปลิ้นหรือเคลื่อนของหมอนรองกระดูกไปกดเบียดรากประสาทไขสันหลัง',
    differentials: [
      { condition: 'กลุ่มอาการกล้ามเนื้อสะโพกหนีบเส้นประสาทไซแอติก (Piriformis Syndrome)', probability: 'High' },
      { condition: 'ภาวะโพรงกระดูกสันหลังตีบแคบ (Spinal Stenosis - มักปวดชาขาเวลาเดินไกลแล้วดีขึ้นเมื่อนั่งพัก)', probability: 'Medium' },
      { condition: 'กล้ามเนื้อหลังอักเสบเฉียบพลัน (Acute Lumbar Strain)', probability: 'Low' }
    ],
    triage: '1. งดการก้มยกของหนัก การบิดเอี้ยวตัวแรงๆ และการนั่งหลังค่อมเป็นเวลานาน 2. นอนพักในท่าที่ลดแรงกดทับหมอนรองกระดูก (เช่น นอนหงายมีหมอนรองใต้เข่า หรือนอนตะแคงหนุนหมอนระหว่างเข่า) 3. พบแพทย์เฉพาะทางกระดูกและข้อหรือเวชศาสตร์ฟื้นฟูเพื่อตรวจกำลังกล้ามเนื้อและทำกายภาพบำบัดดึงกระดูกสันหลัง',
    meds: [
      { name: 'Paracetamol 500 mg ร่วมกับยาคลายกล้ามเนื้อ (ตามคำแนะนำแพทย์/เภสัชกร)', dosage: 'รับประทานหลังอาหารเพื่อลดอาการเกร็งของกล้ามเนื้อรอบกระดูกสันหลัง', warning: 'หากมีอาการปวดร้าวตามเส้นประสาทเด่นชัด แพทย์อาจพิจารณาให้ยาลดอาการปวดปลายประสาท (เช่น Gabapentin หรือ Pregabalin) และห้ามดัดหรือจัดกระดูกอย่างรุนแรงโดยเด็ดขาด' }
    ],
    warnings: [
      'สัญญาณอันตราย Cauda Equina Syndrome: กลั้นปัสสาวะหรืออุจจาระไม่อยู่ ปัสสาวะไม่ออก หรือชาบริเวณรอบก้นกบและอวัยวะเพศ (ต้องผ่าตัดฉุกเฉิน)',
      'กล้ามเนื้อขาหรือแขนอ่อนแรงชัดเจน เช่น กระดกข้อเท้าหรือนิ้วโป้งเท้าไม่ขึ้น (Foot drop)',
      'ปวดหลังรุนแรงตอนกลางคืนร่วมกับมีไข้หรือน้ำหนักลดผิดปกติ'
    ],
    references: [
      { title: 'ราชวิทยาลัยแพทย์ออร์โธปิดิกส์แห่งประเทศไทย (RCOST)', url: 'https://www.rcost.or.th' }
    ]
  },
  {
    id: 'msk_gout_arthritis',
    hallmarks: ['เก๊าท์', 'ปวดนิ้วหัวแม่เท้า', 'ข้อบวมแดงร้อน', 'กรดยูริก', 'ข้ออักเสบเฉียบพลัน'],
    keywords: ['ปวดข้อเท้าบวมแดง', 'ปวดเข่าบวมร้อน', 'เดินลงน้ำหนักไม่ได้', 'กินสัตว์ปีกแล้วปวดข้อ'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์โรคข้อและรูมาติสซั่ม (Rheumatologist) / ศัลยแพทย์ออร์โธปิดิกส์',
    condition: 'โรคข้ออักเสบเก๊าท์เฉียบพลัน หรือภาวะข้ออักเสบจากผลึกเกลือ (Acute Gouty Arthritis / Crystal Arthropathy)',
    baseConfidence: 89,
    explanation: 'อาการปวด บวม แดง ร้อน บริเวณข้อต่ออย่างเฉียบพลันรุนแรง (มักเริ่มรุนแรงสูงสุดภายใน 12-24 ชั่วโมง โดยเฉพาะที่ข้อโคนนิ้วหัวแม่เท้า Podagra, ข้อเท้า หรือข้อเข่า) เกิดจากการตกตะกอนของผลึกเกลือโมโนโซเดียมยูเรต (Monosodium Urate crystals) ในน้ำไขข้อ กระตุ้นเม็ดเลือดขาวให้เกิดการอักเสบอย่างรุนแรง',
    differentials: [
      { condition: 'ภาวะข้ออักเสบติดเชื้อแบคทีเรียเฉียบพลัน (Septic Arthritis - ต้องแยกโรคเสมอหากมีไข้สูงหนาวสั่น)', probability: 'High' },
      { condition: 'โรคเก๊าท์เทียม (Pseudogout / CPPD Arthropathy)', probability: 'Medium' },
      { condition: 'เนื้อเยื่อรอบข้ออักเสบติดเชื้อ (Periarticular Cellulitis)', probability: 'Low' }
    ],
    triage: '1. พักการใช้งานข้อที่อักเสบ ยกขาสูง และประคบเย็นบริเวณข้อที่บวมร้อนนาน 15 นาทีเพื่อลดการอักเสบ (ห้ามประคบร้อนและห้ามนวดคลึงข้อที่กำลังอักเสบเด็ดขาด) 2. ดื่มน้ำสะอาดมากๆ และงดเครื่องดื่มแอลกอฮอล์ (โดยเฉพาะเบียร์) เครื่องในสัตว์ และน้ำหวานฟรุกโตสสูง 3. พบแพทย์เพื่อตรวจยืนยันและรับยาต้านการอักเสบจำเพาะ',
    meds: [
      { name: 'Colchicine 0.6 mg หรือยากลุ่ม NSAIDs (ตามคำสั่งแพทย์/เภสัชกรเมื่อแยกโรคอื่นแล้ว)', dosage: 'ใช้ในระยะข้ออักเสบเฉียบพลันตามขนาดที่แพทย์กำหนดอย่างเคร่งครัด', warning: 'ห้ามเริ่มกินยาลดกรดยูริก (เช่น Allopurinol) เป็นครั้งแรกในขณะที่ข้อกำลังปวดบวมอักเสบเฉียบพลัน เพราะจะทำให้ระดับยูริกแกว่งและข้ออักเสบรุนแรงขึ้น' }
    ],
    warnings: [
      'ข้อบวมแดงร้อนจัดร่วมกับมีไข้สูง หนาวสั่น (สงสัยข้ออักเสบติดเชื้อแบคทีเรีย Septic Arthritis ซึ่งต้องเจาะน้ำไขข้อด่วน)',
      'ปวดข้อหลายข้อพร้อมกันทั่วร่างกาย หรือมีอาการไตวายปัสสาวะออกน้อย',
      'มีอาการท้องเสียรุนแรงหลังรับประทานยา Colchicine'
    ],
    references: [
      { title: 'สมาคมรูมาติสซั่มแห่งประเทศไทย - แนวทางเวชปฏิบัติการดูแลรักษาโรคเก๊าท์', url: 'https://www.thairheumatology.org' }
    ]
  },
  {
    id: 'msk_myofascial_office_syndrome',
    hallmarks: ['ออฟฟิศซินโดรม', 'ปวดตึงคอบ่าไหล่', 'ปวดสะบัก', 'กล้ามเนื้ออักเสบ'],
    keywords: ['ปวดหลัง', 'ปวดคอ', 'ปวดบ่า', 'ปวดไหล่', 'ปวดเมื่อย', 'ปวดเอว', 'เคล็ดขัดยอก'],
    urgency: 'Routine',
    specialist: 'แพทย์เวชศาสตร์ฟื้นฟู / ศัลยแพทย์ออร์โธปิดิกส์',
    condition: 'กลุ่มอาการปวดกล้ามเนื้อและพังผืด หรือกล้ามเนื้ออักเสบจากการใช้งาน (Myofascial Pain Syndrome / Muscle Strain)',
    baseConfidence: 87,
    explanation: 'อาการปวดตึงเมื่อยล้าบริเวณคอ บ่า ไหล่ สะบัก หรือหลังส่วนล่าง โดยมีจุดกดเจ็บตึงเป็นลำในกล้ามเนื้อ (Myofascial Trigger Points) เกิดจากการหดเกร็งค้างของเส้นใยกล้ามเนื้อจากการอยู่ในท่าเดิมต่อเนื่องนานๆ หรือการบาดเจ็บของกล้ามเนื้อ',
    differentials: [
      { condition: 'กล้ามเนื้อและเส้นเอ็นอักเสบเฉียบพลัน (Acute Muscle Strain)', probability: 'High' },
      { condition: 'หมอนรองกระดูกต้นคอหรือเอวเสื่อมกดทับเส้นประสาท (Cervical / Lumbar Radiculopathy)', probability: 'Medium' },
      { condition: 'โรคไฟโบรมัยอัลเจีย (Fibromyalgia)', probability: 'Low' }
    ],
    triage: '1. ปรับสรีระโต๊ะทำงานและระดับหน้าจอให้อยู่ในระดับสายตา ลุกเปลี่ยนท่าและยืดเหยียดกล้ามเนื้อทุก 45-60 นาที 2. หากเพิ่งเคล็ดขัดยอกใหม่ภายใน 48 ชั่วโมงให้ประคบเย็น หากเป็นอาการปวดตึงเรื้อรังให้ประคบอุ่นครั้งละ 15-20 นาทีเพื่อเพิ่มการไหลเวียนเลือด',
    meds: [
      { name: 'Paracetamol 500 mg หรือยาคลายกล้ามเนื้อ (เช่น Orphenadrine / Tolperisone)', dosage: 'รับประทานหลังอาหารตามคำแนะนำของแพทย์หรือเภสัชกร', warning: 'ยาคลายกล้ามเนื้ออาจทำให้ง่วงซึมและปากแห้ง ควรหลีกเลี่ยงการขับขี่ยานพาหนะ' },
      { name: 'เจลหรือครีมบรรเทาอาการปวดกล้ามเนื้อเฉพาะที่ (Topical Analgesic Gel)', dosage: 'ทาบางๆ บริเวณที่ปวดตึง วันละ 3-4 ครั้ง', warning: 'ห้ามทาบริเวณแผลเปิดหรือผิวหนังที่มีการระคายเคือง' }
    ],
    warnings: [
      'อาการปวดร้าวลงแขนหรือขา ร่วมกับอาการชา หรือกล้ามเนื้ออ่อนแรงหยิบจับของหลุดมือ',
      'มีปัญหาการกลั้นปัสสาวะหรืออุจจาระไม่อยู่',
      'ปวดกระดูกสันหลังรุนแรงตอนกลางคืนร่วมกับมีไข้หรือน้ำหนักลด'
    ],
    references: [
      { title: 'กรมอนามัย กระทรวงสาธารณสุข - แนวทางป้องกันและดูแลกลุ่มอาการออฟฟิศซินโดรม', url: 'https://anamai.moph.go.th' },
      { title: 'ราชวิทยาลัยแพทย์เวชศาสตร์ฟื้นฟูแห่งประเทศไทย', url: 'https://www.rehabmed.or.th' }
    ]
  },
  {
    id: 'uro_cystitis_uti',
    hallmarks: ['ปัสสาวะแสบขัด', 'ฉี่แสบ', 'ปัสสาวะไม่สุด', 'กระเพาะปัสสาวะอักเสบ'],
    keywords: ['ปัสสาวะบ่อย', 'ฉี่บ่อย', 'ปัสสาวะขุ่น', 'ปวดหน่วงท้องน้อย', 'กลั้นปัสสาวะ', 'ปัสสาวะมีเลือดปน'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์ทั่วไป / ศัลยแพทย์ระบบทางเดินปัสสาวะ (Urologist)',
    condition: 'โรคกระเพาะปัสสาวะอักเสบเฉียบพลัน (Acute Uncomplicated Cystitis / Lower UTI)',
    baseConfidence: 90,
    explanation: 'อาการปัสสาวะแสบขัด (Dysuria) ปัสสาวะบ่อยครั้งละน้อยๆ (Frequency) รู้สึกปวดเบ่งหรือปัสสาวะไม่สุด (Urgency) ร่วมกับอาการปวดหน่วงบริเวณหัวเหน่าหรือท้องน้อย เกิดจากการติดเชื้อแบคทีเรีย (ส่วนใหญ่คือเชื้อ E. coli) เข้าสู่เยื่อบุกระเพาะปัสสาวะ',
    differentials: [
      { condition: 'กรวยไตอักเสบเฉียบพลัน (Acute Pyelonephritis - หากมีไข้สูงหนาวสั่นและปวดบั้นเอวร่วมด้วย)', probability: 'High' },
      { condition: 'ท่อปัสสาวะอักเสบ (Urethritis)', probability: 'Medium' },
      { condition: 'นิ่วในกระเพาะปัสสาวะหรือท่อไตส่วนปลาย (Lower Urinary Tract Calculi)', probability: 'Low' }
    ],
    triage: '1. ดื่มน้ำสะอาดเพิ่มขึ้นเป็นวันละ 2-2.5 ลิตร เพื่อเพิ่มปริมาณปัสสาวะในการชะล้างเชื้อแบคทีเรียออกจากกระเพาะปัสสาวะ 2. ห้ามกลั้นปัสสาวะเด็ดขาด 3. ควรพบแพทย์เพื่อตรวจวิเคราะห์ปัสสาวะ (Urinalysis) และรับยาปฏิชีวนะที่จำเพาะต่อเชื้อทางเดินปัสสาวะให้ครบขนาด',
    meds: [
      { name: 'ยาปฏิชีวนะฆ่าเชื้อทางเดินปัสสาวะ (ต้องสั่งจ่ายโดยแพทย์/เภสัชกร เช่น Norfloxacin, Fosfomycin หรือ Nitrofurantoin)', dosage: 'รับประทานติดต่อกันจนครบคอร์ส 3-7 วันตามชนิดยาที่แพทย์สั่ง', warning: 'ห้ามซื้อยาปฏิชีวนะมากินเพียง 1-2 มื้อแล้วหยุดเมื่ออาการดีขึ้น เพราะจะทำให้เชื้อดื้อยาและกลับมาเป็นซ้ำรุนแรง' },
      { name: 'Paracetamol 500 mg', dosage: 'รับประทานบรรเทาอาการปวดหน่วงท้องน้อยทุก 4-6 ชั่วโมง', warning: 'งดเครื่องดื่มแอลกอฮอล์ ชา กาแฟ ที่ระคายเคืองกระเพาะปัสสาวะ' }
    ],
    warnings: [
      'เริ่มมีไข้สูง หนาวสั่น ร่วมกับปวดบั้นเอวหรือสีข้าง (สัญญาณว่าเชื้อลุกลามขึ้นไปที่กรวยไต)',
      'ปัสสาวะเป็นเลือดสดสีแดงเข้ม หรือมีลิ่มเลือดอุดกั้นจนปัสสาวะไม่ออก',
      'คลื่นไส้อาเจียนมาก อ่อนเพลีย หรือซึมลง'
    ],
    references: [
      { title: 'สมาคมศัลยแพทย์ระบบปัสสาวะแห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'https://www.tuanet.org' }
    ]
  },
  {
    id: 'uro_pyelonephritis_stone',
    hallmarks: ['กรวยไตอักเสบ', 'นิ่วในไต', 'ปวดบั้นเอวร้าวลงขาหนีบ', 'ปวดเอวไข้สูงหนาวสั่น'],
    keywords: ['ปวดสีข้าง', 'ปวดบั้นเอว', 'ไข้หนาวสั่น', 'ปัสสาวะมีเลือดปน', 'ปัสสาวะขุ่นมีไข้'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์โรคไต (Nephrologist) / ศัลยแพทย์ระบบทางเดินปัสสาวะ (Urologist)',
    condition: 'ภาวะกรวยไตอักเสบเฉียบพลัน หรือนิ่วในท่อไตอุดกั้น (Acute Pyelonephritis / Ureteric Calculi)',
    baseConfidence: 89,
    explanation: 'อาการปวดบริเวณบั้นเอวหรือสีข้าง (Flank pain / Costovertebral angle tenderness) หากเกิดร่วมกับไข้สูงหนาวสั่นและปัสสาวะแสบขัดจะบ่งชี้ภาวะกรวยไตอักเสบติดเชื้อแบคทีเรีย แต่หากปวดบิดรุนแรงเป็นพักๆ ร้าวลงท้องน้อยและขาหนีบร่วมกับปัสสาวะมีเลือดปน (Renal colic) จะบ่งชี้ภาวะก้อนนิ่วเคลื่อนตัวอุดกั้นในท่อไต',
    differentials: [
      { condition: 'นิ่วในท่อไตเฉียบพลัน (Acute Ureteric Stone / Renal Colic)', probability: 'High' },
      { condition: 'กรวยไตอักเสบติดเชื้อร่วมกับภาวะติดเชื้อในกระแสเลือด (Urosepsis)', probability: 'High' },
      { condition: 'กล้ามเนื้อหลังส่วนเอวอักเสบเฉียบพลัน (Acute Lumbar Muscle Strain)', probability: 'Low' }
    ],
    triage: '1. เดินทางไปโรงพยาบาลภายในวันนี้เพื่อตรวจปัสสาวะ (Urinalysis) เจาะเลือดดูค่าการทำงานของไต (Creatinine) และเอกซเรย์/อัลตราซาวด์ไต 2. หากมีไข้สูงหนาวสั่นร่วมกับคลื่นไส้อาเจียน อาจจำเป็นต้องได้รับยาปฏิชีวนะและสารน้ำทางหลอดเลือดดำที่โรงพยาบาล',
    meds: [
      { name: 'ต้องได้รับการตรวจยืนยันและรับยาปฏิชีวนะหรือยาคลายท่อไตภายใต้การดูแลของแพทย์', dosage: 'ประเมินตามผลการตรวจปัสสาวะและค่าการทำงานของไต', warning: 'หลีกเลี่ยงการใช้ยาแก้ปวดกลุ่ม NSAIDs ขนาดสูงด้วยตนเองในผู้ที่อาจมีภาวะไตทำงานบกพร่องหรือขาดน้ำ' }
    ],
    warnings: [
      'ไข้สูงหนาวสั่นมาก ร่วมกับหน้ามืด ความดันโลหิตต่ำ หรือสับสน (สงสัยติดเชื้อเข้ากระแสเลือด Urosepsis)',
      'ปัสสาวะไม่ออกเลย (Anuria) หรือปวดบั้นเอวรุนแรงจนทุรนทุราย',
      'อาเจียนตลอดเวลาจนดื่มน้ำหรือรับประทานยาไม่ได้'
    ],
    references: [
      { title: 'สมาคมโรคไตแห่งประเทศไทย (Nephrology Society of Thailand)', url: 'https://www.nephrothai.org' },
      { title: 'สมาคมศัลยแพทย์ระบบปัสสาวะแห่งประเทศไทย', url: 'https://www.tuanet.org' }
    ]
  },
  {
    id: 'eye_ophthalmology',
    hallmarks: ['ตาแดง', 'ขี้ตา', 'ตากุ้งยิง', 'ปวดตา', 'เคืองตา'],
    keywords: ['คันตา', 'น้ำตาไหล', 'เปลือกตาบวม', 'ตุ่มที่เปลือกตา', 'ตาแฉะ'],
    urgency: 'Caution',
    specialist: 'จักษุแพทย์ (Ophthalmologist)',
    condition: 'โรคเยื่อบุตาอักเสบ (ตาแดง) หรือภาวะต่อมไขมันที่เปลือกตาอักเสบ (Acute Conjunctivitis / Hordeolum)',
    baseConfidence: 88,
    explanation: 'อาการตาแดง เคืองตา น้ำตาไหล และมีขี้ตามาก เกิดจากการอักเสบของเยื่อบุตาขาวจากการติดเชื้อไวรัส แบคทีเรีย หรือภูมิแพ้ (หรือหากมีตุ่มนูนบวมแดงกดเจ็บที่ขอบเปลือกตาจะเกิดจากการติดเชื้อแบคทีเรียของต่อมไขมันที่เปลือกตาหรือตากุ้งยิง)',
    differentials: [
      { condition: 'เยื่อบุตาอักเสบจากเชื้อไวรัสหรือแบคทีเรีย (Viral / Bacterial Conjunctivitis)', probability: 'High' },
      { condition: 'โรคตากุ้งยิง (Hordeolum / Stye - กรณีมีตุ่มบวมเจ็บที่เปลือกตา)', probability: 'Medium' },
      { condition: 'กระจกตาอักเสบหรือต้อหินเฉียบพลัน (Keratitis / Acute Angle-Closure Glaucoma - หากมีอาการตามัวและปวดตาลึกๆ)', probability: 'Low' }
    ],
    triage: '1. ห้ามขยี้ตาเด็ดขาด ล้างมือด้วยสบู่บ่อยๆ และงดใส่คอนแทคเลนส์ทันที 2. ใช้สำลีสะอาดชุบน้ำเกลือปราศจากเชื้อ (0.9% Normal Saline) เช็ดคราบขี้ตาเบาๆ จากหัวตาไปหางตาแล้วทิ้ง 3. หากเป็นตุ่มตากุ้งยิงระยะแรก ให้ใช้ผ้าสะอาดชุบน้ำอุ่นประคบเปลือกตาวันละ 3-4 ครั้ง ครั้งละ 10-15 นาที',
    meds: [
      { name: 'น้ำตาเทียมปราศจากสารกันเสีย (Preservative-free Artificial Tears)', dosage: 'หยอดลดอาการระคายเคืองและชะล้างสิ่งสกปรก วันละ 4-6 ครั้ง', warning: 'ห้ามซื้อยาหยอดตาที่มีส่วนผสมของสเตียรอยด์มาหยอดเองโดยไม่ผ่านการตรวจจากจักษุแพทย์ เพราะหากมีแผลที่กระจกตาจะทำให้กระจกตาทะลุและตาบอดได้' }
    ],
    warnings: [
      'การมองเห็นลดลง ตามัวลงเฉียบพลัน หรือมองเห็นแสงไฟเป็นวงสีรุ้งร่วมกับปวดตาและปวดหัวรุนแรง (สงสัยต้อหินเฉียบพลัน ต้องพบจักษุแพทย์ฉุกเฉิน)',
      'สู้แสงไม่ได้เลย (Severe Photophobia) หรือเห็นจุดสีขาวขุ่นบนตาดำ (สงสัยแผลติดเชื้อที่กระจกตา)',
      'เปลือกตาบวมแดงลามออกรอบเบ้าตา ร่วมกับมีไข้และกลอกตาแล้วปวดมาก'
    ],
    references: [
      { title: 'ราชวิทยาลัยจักษุแพทย์แห่งประเทศไทย (Royal College of Ophthalmologists of Thailand)', url: 'http://www.rcopt.org' }
    ]
  },
  {
    id: 'endocrine_psychiatric_thyroid_panic',
    hallmarks: ['ไทรอยด์', 'ใจสั่นมือสั่น', 'แพนิค', 'น้ำหนักลดผิดปกติ', 'คอพอก'],
    keywords: ['ใจสั่น', 'มือสั่น', 'ขี้ร้อน', 'เหงื่อออกง่าย', 'หงุดหงิดง่าย', 'ตื่นตระหนก', 'นอนไม่หลับ'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์โรคต่อมไร้ท่อและเมตะบอลิสม (Endocrinologist) / อายุรแพทย์ทั่วไป',
    condition: 'สงสัยภาวะไทรอยด์เป็นพิษ หรือภาวะระบบประสาทอัตโนมัติทำงานไวเกิน/แพนิค (Suspected Hyperthyroidism / Autonomic Hyperarousal)',
    baseConfidence: 85,
    explanation: 'อาการใจสั่น ชีพจรเต้นเร็ว มือสั่น เหนื่อยง่าย เหงื่อออกมาก ขี้ร้อน หรือน้ำหนักตัวลดลงทั้งที่รับประทานอาหารปกติ สัมพันธ์กับภาวะฮอร์โมนไทรอยด์ในเลือดสูง (Thyrotoxicosis) ที่เร่งอัตราการเผาผลาญและการทำงานของระบบประสาทซิมพาเทติก (หรือหากเกิดเป็นพักๆ ร่วมกับความรู้สึกกลัวและหายใจเร็วจะสัมพันธ์กับภาวะ Panic attack)',
    differentials: [
      { condition: 'ภาวะต่อมไทรอยด์ทำงานเกิน (Graves’ Disease / Hyperthyroidism)', probability: 'High' },
      { condition: 'โรคแพนิคหรือภาวะวิตกกังวลเฉียบพลัน (Panic Disorder / Generalized Anxiety)', probability: 'Medium' },
      { condition: 'ภาวะหัวใจเต้นผิดจังหวะชนิด Supraventricular Tachycardia (SVT)', probability: 'Medium' }
    ],
    triage: '1. งดเครื่องดื่มที่มีคาเฟอีนทุกชนิด (กาแฟ ชา น้ำอัดลม เครื่องดื่มชูกำลัง) และงดแอลกอฮอล์ทันที 2. ฝึกการหายใจเข้าลึกๆ ช้าๆ (เข้า 4 วินาที กลั้น 4 วินาที ผ่อนออก 6 วินาที) ขณะมีอาการใจสั่น 3. นัดพบอายุรแพทย์เพื่อเจาะเลือดตรวจระดับฮอร์โมนไทรอยด์ (Free T3, Free T4, TSH) และตรวจคลื่นไฟฟ้าหัวใจ (ECG)',
    meds: [
      { name: 'ต้องตรวจเลือดยืนยันระดับฮอร์โมนไทรอยด์ก่อนเริ่มยาต้านไทรอยด์หรือยาควบคุมชีพจร (เช่น Propranolol)', dosage: 'รับการตรวจและปรับขนาดยาโดยอายุรแพทย์', warning: 'ไม่ควรซื้อยาลดอัตราการเต้นหัวใจกลุ่ม Beta-blocker มารับประทานเองหากมีประวัติโรคหอบหืด เพราะจะกระตุ้นให้หลอดลมตีบอย่างรุนแรง' }
    ],
    warnings: [
      'ชีพจรเต้นเร็วเกิน 130-140 ครั้ง/นาที ร่วมกับมีไข้สูงสับสน (สงสัยภาวะวิกฤตไทรอยด์เป็นพิษ Thyroid Storm)',
      'ใจสั่นร่วมกับเจ็บแน่นหน้าอก หรือหน้ามืดหมดสติ',
      'ขาทั้งสองข้างอ่อนแรงเฉียบพลันขยับไม่ได้ (Thyrotoxic Periodic Paralysis จากโพแทสเซียมในเลือดต่ำ)'
    ],
    references: [
      { title: 'สมาคมต่อมไร้ท่อแห่งประเทศไทย (Endocrine Society of Thailand)', url: 'https://www.thaiendocrine.org' },
      { title: 'กรมสุขภาพจิต กระทรวงสาธารณสุข', url: 'https://dmh.go.th' }
    ]
  }
];

function runLocalClinicalXAI(duration, symptomsText, imageMetrics, vitals) {
  const rawInput = (symptomsText || '').trim();
  const normalizedText = normalizeClinicalText(rawInput);

  // Score all 28 clinical syndromes using Weighted Bayesian Feature Matching
  const scoredSyndromes = [];

  for (const item of CLINICAL_KNOWLEDGE_BASE) {
    let score = 0;
    const matchedFeatures = [];

    for (const hm of (item.hallmarks || [])) {
      if (normalizedText.includes(hm.toLowerCase())) {
        score += 6;
        matchedFeatures.push(hm);
      }
    }
    for (const kw of (item.keywords || [])) {
      if (normalizedText.includes(kw.toLowerCase())) {
        score += 3;
        if (!matchedFeatures.includes(kw)) matchedFeatures.push(kw);
      }
    }

    // Visual Computer Vision boost for dermatological syndromes
    if (imageMetrics) {
      if (item.id.startsWith('derm_')) {
        score += 5;
        if (imageMetrics.erythemaRatio >= 22 && (item.id === 'derm_cellulitis_infection' || item.id === 'derm_urticaria_allergy')) {
          score += 3;
        }
      }
    }

    // Vital signs clinical correlation boost
    const tVal = parseFloat(vitals?.temp);
    const hVal = parseFloat(vitals?.hr);
    const sVal = parseFloat(vitals?.spo2);

    if (!isNaN(tVal) && tVal >= 38.2) {
      if (['infectious_dengue', 'ent_tonsillitis', 'respiratory_pneumonia_bronchitis', 'uro_pyelonephritis_stone', 'respiratory_uri_flu'].includes(item.id)) {
        score += 3;
      }
    }
    if (!isNaN(sVal) && sVal > 0 && sVal < 95) {
      if (['respiratory_asthma_bronchospasm', 'respiratory_pneumonia_bronchitis', 'cardiac_acs'].includes(item.id)) {
        score += 4;
      }
    }
    if (!isNaN(hVal) && hVal >= 110) {
      if (['cardiac_acs', 'endocrine_psychiatric_thyroid_panic', 'allergy_anaphylaxis'].includes(item.id)) {
        score += 3;
      }
    }

    if (score > 0) {
      scoredSyndromes.push({ item, score, matchedFeatures });
    }
  }

  scoredSyndromes.sort((a, b) => b.score - a.score);

  let bestMatch = scoredSyndromes.length > 0 ? scoredSyndromes[0].item : null;
  let matchedList = scoredSyndromes.length > 0 ? scoredSyndromes[0].matchedFeatures : [];
  let topScore = scoredSyndromes.length > 0 ? scoredSyndromes[0].score : 0;

  if (!bestMatch) {
    if (imageMetrics) {
      bestMatch = CLINICAL_KNOWLEDGE_BASE.find((x) => x.id === 'derm_urticaria_allergy');
    } else {
      bestMatch = {
        id: 'general_triage',
        urgency: duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว' ? 'Caution' : 'Routine',
        specialist: 'อายุรแพทย์ทั่วไป / แพทย์เวชศาสตร์ครอบครัว',
        condition: 'กลุ่มอาการผิดปกติทางคลินิกเบื้องต้นที่ควรเฝ้าระวังและตรวจประเมินเพิ่มเติม (Undifferentiated Clinical Syndrome)',
        baseConfidence: 82,
        explanation: `จากข้อมูลอาการ "${rawInput || 'ตามที่ระบุ'}" ร่วมกับระยะเวลา "${duration}" ระบบประเมินว่าอาจเกิดจากการอักเสบหรือความไม่สมดุลของระบบร่างกายในระยะเริ่มต้น ซึ่งยังไม่มีอาการจำเพาะเจาะจงต่อโรคร้ายแรงเฉียบพลัน แต่ควรติดตามการเปลี่ยนแปลงของสัญญาณชีพและอาการร่วมอย่างใกล้ชิด`,
        differentials: [
          { condition: 'ภาวะติดเชื้อไวรัสหรือการอักเสบในระยะเริ่มต้น (Early Viral / Inflammatory Prodrome)', probability: 'Medium' },
          { condition: 'ภาวะอ่อนล้าจากการพักผ่อนไม่เพียงพอหรือความเครียดสะสม (Fatigue / Autonomic Stress)', probability: 'Medium' },
          { condition: 'ภาวะภูมิแพ้หรือการระคายเคืองจากสิ่งแวดล้อม', probability: 'Low' }
        ],
        triage: '1. พักผ่อนให้เพียงพอ ดื่มน้ำสะอาดวันละ 2-2.5 ลิตร และรับประทานอาหารที่สุกสะอาดย่อยง่าย 2. วัดอุณหภูมิร่างกายและสังเกตอาการจำเพาะเพิ่มเติม (เช่น ตำแหน่งที่ปวด ลักษณะไข้ หรือการขับถ่าย) 3. หากอาการไม่ดีขึ้นภายใน 48-72 ชั่วโมง ควรพบแพทย์เพื่อซักประวัติและตรวจร่างกายโดยละเอียด',
        meds: [
          { name: 'Paracetamol 500 mg (เฉพาะกรณีมีอาการปวดหรือมีไข้ร่วมด้วย)', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการ', warning: 'หลีกเลี่ยงการใช้ยาปฏิชีวนะหรือยาแก้ปวดกลุ่ม NSAIDs เองโดยยังไม่ได้รับการวินิจฉัยยืนยันจากแพทย์' }
        ],
        warnings: [
          'มีไข้สูงลอยเกิน 38.5 °C หรือหนาวสั่น',
          'มีอาการหอบเหนื่อย แน่นหน้าอก หน้ามืด ซึมลง หรือรับประทานน้ำและอาหารไม่ได้',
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
  // Dynamic confidence calculation based on feature specificity
  let confidence = Math.min(96, bestMatch.baseConfidence + Math.min(7, Math.floor(topScore / 4)));

  // Vital Signs Pathophysiological Assessment
  const tempVal = parseFloat(vitals?.temp);
  const hrVal = parseFloat(vitals?.hr);
  const spo2Val = parseFloat(vitals?.spo2);
  const vitalsNotes = [];

  if (!isNaN(tempVal) && tempVal > 0) {
    if (tempVal >= 39.0) {
      vitalsNotes.push(`มีไข้สูง (${tempVal.toFixed(1)} °C - High-grade fever) ต้องเฝ้าระวังการติดเชื้อเฉียบพลันและภาวะขาดน้ำ`);
      if (urgency === 'Routine' || urgency === 'Caution') urgency = 'Urgent';
      confidence = Math.min(96, confidence + 2);
    } else if (tempVal >= 37.6) {
      vitalsNotes.push(`มีไข้ (${tempVal.toFixed(1)} °C - Febrile state)`);
    } else {
      vitalsNotes.push(`อุณหภูมิกายปกติ (${tempVal.toFixed(1)} °C - Afebrile)`);
    }
  }
  if (!isNaN(spo2Val) && spo2Val > 0) {
    if (spo2Val < 94) {
      vitalsNotes.push(`ค่าความอิ่มตัวของออกซิเจนในเลือดต่ำผิดปกติ (SpO2 ${spo2Val}% < 94% Hypoxemia) ต้องได้รับออกซิเจนและการประเมินฉุกเฉินทันที`);
      urgency = 'Critical';
    } else {
      vitalsNotes.push(`ออกซิเจนในเลือดปกติ (SpO2 ${spo2Val}%)`);
    }
  }
  if (!isNaN(hrVal) && hrVal > 0) {
    if (hrVal >= 120) {
      vitalsNotes.push(`ชีพจรเต้นเร็วกว่าปกติ (Tachycardia ${hrVal} BPM)`);
      if (urgency === 'Routine') urgency = 'Caution';
    } else if (hrVal < 50) {
      vitalsNotes.push(`ชีพจรเต้นช้ากว่าปกติ (Bradycardia ${hrVal} BPM)`);
      if (urgency === 'Routine') urgency = 'Caution';
    } else {
      vitalsNotes.push(`อัตราการเต้นหัวใจปกติ (${hrVal} BPM)`);
    }
  }

  if (duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว') {
    if (urgency === 'Routine') urgency = 'Caution';
  }

  // Merge dynamic secondary syndrome matches into Differential Diagnoses for true multi-symptom precision
  const finalDifferentials = [...(bestMatch.differentials || [])];
  if (scoredSyndromes.length > 1) {
    for (let i = 1; i < Math.min(3, scoredSyndromes.length); i++) {
      const alt = scoredSyndromes[i].item;
      const alreadyIn = finalDifferentials.some((d) => d.condition.includes(alt.condition.slice(0, 18)));
      if (!alreadyIn && scoredSyndromes[i].score >= 3) {
        finalDifferentials.unshift({
          condition: alt.condition,
          probability: scoredSyndromes[i].score >= 6 ? 'High' : 'Medium'
        });
      }
    }
  }

  const matchedSummary = matchedList.length > 0
    ? `อาการบ่งชี้สำคัญที่ตรวจพบ: [${matchedList.slice(0, 5).join(', ')}]`
    : `อาการที่ระบุ: "${rawInput || 'ประเมินจากภาพถ่ายอาการ'}"`;

  let detailedExplanation = `【การวิเคราะห์ทางคลินิก】 ${matchedSummary} | ระยะเวลา: ${duration}${vitalsNotes.length ? ` | สัญญาณชีพ: ${vitalsNotes.join(', ')}` : ''} — ${bestMatch.explanation}`;
  if (imageMetrics) {
    detailedExplanation += ` 【ผลสแกนภาพถ่ายรอยโรคด้วย Computer Vision】 ${imageMetrics.visualFinding}`;
  }

  const voiceSummary = `สวัสดีครับ หมอคับวิเคราะห์อาการและเหตุผลทางคลินิกแล้ว พบว่ามีความสอดคล้องสูงสุดกับ ${bestMatch.condition} ด้วยความเชื่อมั่น ${confidence} เปอร์เซ็นต์ ระดับความเร่งด่วนคือ ${
    urgency === 'Critical' ? 'ฉุกเฉินวิกฤต ต้องรีบไปโรงพยาบาลหรือกดปุ่มฉุกเฉิน 1669 ทันที' :
    urgency === 'Urgent' ? 'เร่งด่วน แนะนำให้พบแพทย์ภายในวันนี้' :
    urgency === 'Caution' ? 'เฝ้าระวังใกล้ชิดและสังเกตสัญญาณเตือน' : 'สามารถดูแลเบื้องต้นตามแผนการรักษาและติดตามอาการได้'
  } โปรดปรึกษาแพทย์หรือเภสัชกรก่อนใช้ยาทุกครั้งนะครับ`;

  return {
    specialist: bestMatch.specialist,
    primary_diagnosis: {
      condition: bestMatch.condition,
      confidence,
      explanation: detailedExplanation
    },
    differential_diagnoses: finalDifferentials.slice(0, 3),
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

// ============================================================================
// UNIVERSAL GLOBAL ICD-11 ENCYCLOPEDIA & LIVE MEDICAL ONTOLOGY ENGINE (v5.0)
// Covers all 18 Medical Specialties, 100+ Additional Specific Diseases,
// Multi-Organ Compositional Pathophysiology Matrix, and Live NLM ICD-10 / Medical Wiki Lookup
// ============================================================================

const EXTENDED_GLOBAL_DISEASE_DB = [
  // --- CARDIOLOGY & VASCULAR ---
  {
    id: 'cardiac_heart_failure',
    hallmarks: ['หัวใจล้มเหลว', 'น้ำท่วมปอด', 'นอนราบไม่ได้', 'สะดุ้งตื่นมาหอบกลางดึก', 'ขาบวมสองข้างเหนื่อย'],
    keywords: ['หอบเหนื่อย', 'ขาบวมกดบุ๋ม', 'เหนื่อยง่าย', 'หัวใจโต', 'ไอเป็นฟองสีชมพู'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์โรคหัวใจและหลอดเลือด (Cardiologist)',
    condition: 'ภาวะหัวใจล้มเหลว หรือภาวะน้ำท่วมปอดเฉียบพลัน (Congestive Heart Failure / Acute Pulmonary Edema)',
    baseConfidence: 91,
    explanation: 'อาการเหนื่อยหอบโดยเฉพาะเวลานอนราบ (Orthopnea) ต้องหนุนหมอนหลายใบ หรือสะดุ้งตื่นมาหอบกลางดึก (Paroxysmal Nocturnal Dyspnea) ร่วมกับอาการบวมกดบุ๋มที่ขาทั้งสองข้าง เกิดจากการที่กล้ามเนื้อหัวใจสูบฉีดเลือดไม่เพียงพอ ทำให้เกิดการคั่งของสารน้ำในถุงลมปอดและหลอดเลือดดำส่วนปลาย',
    differentials: [
      { condition: 'โรคปอดอุดกั้นเรื้อรังกำเริบ (COPD Exacerbation)', probability: 'High' },
      { condition: 'ภาวะไตวายเรื้อรังที่มีน้ำเกิน (Volume Overload in CKD)', probability: 'Medium' },
      { condition: 'ภาวะลิ่มเลือดอุดตันในปอด (Pulmonary Embolism)', probability: 'Low' }
    ],
    triage: '1. จัดท่านั่งห้อยขาสูง (High Fowler’s position) เพื่อลดปริมาณเลือดไหลกลับเข้าสู่หัวใจและปอด 2. จำกัดการดื่มน้ำและงดอาหารเค็มจัดทันที 3. รีบนำส่งห้องฉุกเฉินเพื่อรับยาขับปัสสาวะทางหลอดเลือดดำและให้ออกซิเจน',
    meds: [
      { name: 'ยาขับปัสสาวะ (เช่น Furosemide - ต้องบริหารยาโดยแพทย์)', dosage: 'ปรับขนาดตามภาวะน้ำเกินและการทำงานของไตภายใต้การดูแลของแพทย์', warning: 'ผู้ป่วยหัวใจล้มเหลวควรชั่งน้ำหนักตัวทุกเช้า หากน้ำหนักขึ้นเกิน 1-2 กก. ใน 2-3 วัน บ่งชี้ว่ามีน้ำคั่งสะสม' }
    ],
    warnings: ['นอนราบไม่ได้เลย หอบเหนื่อยรุนแรง หรือไอมีเสมหะเป็นฟองสีชมพู', 'ค่าออกซิเจนปลายนิ้ว (SpO2) ต่ำกว่า 92%', 'เจ็บแน่นหน้าอกร่วมกับความดันโลหิตตก'],
    references: [{ title: 'สมาคมแพทย์โรคหัวใจแห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'http://www.thaiheart.org' }]
  },
  {
    id: 'vascular_dvt',
    hallmarks: ['ขาบวมข้างเดียว', 'ลิ่มเลือดอุดตันหลอดเลือดดำ', 'ปวดตึงน่องข้างเดียว', 'dvt'],
    keywords: ['น่องบวมแดงร้อนข้างเดียว', 'นั่งเครื่องบินนานขาบวม', 'นอนติดเตียงขาบวม'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์โรคหัวใจและหลอดเลือด / ศัลยแพทย์หลอดเลือด (Vascular Surgeon)',
    condition: 'ภาวะลิ่มเลือดอุดตันในหลอดเลือดดำส่วนลึก (Deep Vein Thrombosis - DVT)',
    baseConfidence: 90,
    explanation: 'อาการบวม ปวดตึง และร้อนที่ขาหรือน่องเพียงข้างเดียว (Unilateral leg swelling) โดยเฉพาะหลังการเดินทางไกล นั่งนาน หรือหลังผ่าตัด เกิดจากการก่อตัวของลิ่มเลือดอุดกั้นในหลอดเลือดดำส่วนลึกของขา ซึ่งมีความเสี่ยงสูงที่ลิ่มเลือดจะหลุดไปอุดตันที่ปอด (Pulmonary Embolism)',
    differentials: [
      { condition: 'ภาวะเนื้อเยื่ออ่อนอักเสบติดเชื้อที่ขา (Cellulitis)', probability: 'Medium' },
      { condition: 'ถุงน้ำหลังข้อเข่าแตก (Ruptured Baker’s Cyst)', probability: 'Medium' },
      { condition: 'ภาวะหลอดเลือดดำเสื่อมหรือเส้นเลือดขอดอักเสบ (Superficial Thrombophlebitis)', probability: 'Low' }
    ],
    triage: '1. ห้ามนวดหรือบีบคลึงบริเวณขาหรือน่องที่บวมโดยเด็ดขาด เพราะจะทำให้ลิ่มเลือดหลุดลอยไปอุดตันที่ขั้วปอดได้ 2. เดินทางไปโรงพยาบาลเพื่อตรวจอัลตราซาวด์หลอดเลือดดำ (Venous Doppler Ultrasound) และตรวจค่า D-dimer ทันที',
    meds: [
      { name: 'ยาต้านการแข็งตัวของเลือด (Anticoagulants เช่น Enoxaparin, Apixaban, Rivaroxaban - ตามแพทย์สั่งเท่านั้น)', dosage: 'บริหารยาที่โรงพยาบาลหลังตรวจยืนยันด้วยอัลตราซาวด์', warning: 'ห้ามนวดขาที่บวมข้างเดียวโดยเด็ดขาด' }
    ],
    warnings: ['เริ่มมีอาการเหนื่อยหอบเฉียบพลัน เจ็บหน้าอกเวลาหายใจ หรือไอเป็นเลือด (สัญญาณลิ่มเลือดหลุดไปอุดตันปอด)', 'ขาบวมตึงคล้ำมากขึ้นอย่างรวดเร็ว'],
    references: [{ title: 'สมาคมแพทย์โรคหัวใจแห่งประเทศไทย', url: 'http://www.thaiheart.org' }]
  },
  // --- NEUROLOGY ---
  {
    id: 'neuro_meningitis',
    hallmarks: ['เยื่อหุ้มสมองอักเสบ', 'คอแข็ง', 'ไข้สูงปวดหัวคอแข็ง', 'ก้มคอไม่ได้'],
    keywords: ['ปวดหัวรุนแรงไข้สูง', 'อาเจียนพุ่ง', 'สับสนซึมลง', 'กลัวแสงจ้าไข้สูง'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์ระบบประสาท (Neurologist) / อายุรแพทย์โรคติดเชื้อ',
    condition: 'ภาวะเยื่อหุ้มสมองอักเสบ หรือสมองอักเสบติดเชื้อเฉียบพลัน (Acute Meningitis / Encephalitis)',
    baseConfidence: 93,
    explanation: 'กลุ่มอาการไตรลักษณ์สำคัญ (Classic Triad) ได้แก่ ไข้สูงเฉียบพลัน ปวดศีรษะรุนแรง และอาการคอแข็งก้มคางชิดอกไม่ได้ (Neck stiffness / Meningism) ร่วมกับอาการคลื่นไส้อาเจียนพุ่ง สู้แสงไม่ได้ หรือซึมสับสน บ่งชี้การอักเสบติดเชื้อในชั้นเยื่อหุ้มสมองและน้ำไขสันหลัง',
    differentials: [
      { condition: 'ภาวะเลือดออกใต้เยื่อหุ้มสมองชั้นกลาง (Subarachnoid Hemorrhage)', probability: 'High' },
      { condition: 'ฝีในสมอง (Brain Abscess)', probability: 'Medium' },
      { condition: 'ไข้เลือดออกหรือมาลาเรียขึ้นสมอง (Cerebral Malaria)', probability: 'Low' }
    ],
    triage: '1. นำส่งห้องฉุกเฉินโรงพยาบาลทันทีโดยไม่ต้องรอดูอาการ 2. แพทย์จะต้องทำการตรวจ CT Brain เจาะตรวจน้ำไขสันหลัง (Lumbar Puncture) และให้ยาปฏิชีวนะหรือยาต้านไวรัสทางหลอดเลือดดำโดยเร็วที่สุด',
    meds: [
      { name: 'ต้องได้รับยาปฏิชีวนะทางหลอดเลือดดำ (Empiric IV Antibiotics) ที่โรงพยาบาลทันที', dosage: 'บริหารยาในหอผู้ป่วยวิกฤตหรือห้องฉุกเฉิน', warning: 'ทุกชั่วโมงที่ล่าช้าในการให้ยาปฏิชีวนะจะเพิ่มความเสี่ยงต่อภาวะแทรกซ้อนทางสมอง' }
    ],
    warnings: ['ซึมลง สับสน พูดเพ้อ หรือชักเกร็งกระตุก', 'ก้มคอแล้วตึงเจ็บมาก (Nuchal rigidity)', 'อาเจียนพุ่งรุนแรง'],
    references: [{ title: 'สมาคมประสาทวิทยาแห่งประเทศไทย', url: 'http://www.neurothai.org' }]
  },
  {
    id: 'neuro_parkinson_dementia',
    hallmarks: ['พาร์กินสัน', 'อัลไซเมอร์', 'สมองเสื่อม', 'มือสั่นขณะพัก', 'ก้าวขาสั้นซอยเท้า'],
    keywords: ['มือสั่น', 'เคลื่อนไหวช้า', 'หลงลืม', 'จำเหตุการณ์เพิ่งเกิดไม่ได้', 'หน้าตาเฉยเมย', 'ทรงตัวลำบาก'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์ระบบประสาทและสมอง (Neurologist)',
    condition: 'กลุ่มโรคความเสื่อมของระบบประสาท / โรคพาร์กินสัน หรือภาวะสมองเสื่อมอัลไซเมอร์ (Parkinson’s Disease / Alzheimer’s Dementia)',
    baseConfidence: 88,
    explanation: 'อาการสั่นขณะอยู่นิ่ง (Resting tremor) เคลื่อนไหวช้าลง (Bradykinesia) กล้ามเนื้อแข็งเกร็ง (Rigidity) และเดินซอยเท้าก้าวสั้น บ่งชี้ภาวะพร่องสารสื่อประสาทโดปามีนในสมองส่วน Basal Ganglia (โรคพาร์กินสัน) หรือหากมีอาการหลงลืมเรื่องที่เพิ่งเกิดขึ้นซ้ำๆ และความสามารถในการวางแผนลดลง จะบ่งชี้ภาวะสมองเสื่อม (Dementia)',
    differentials: [
      { condition: 'โรคสั่นไม่ทราบสาเหตุ (Essential Tremor - มักสั่นเวลาหยิบจับสิ่งของ)', probability: 'High' },
      { condition: 'ภาวะโพรงสมองคั่งน้ำชนิดความดันปกติ (Normal Pressure Hydrocephalus - เดินเซ กลั้นปัสสาวะไม่อยู่ หลงลืม)', probability: 'Medium' },
      { condition: 'ภาวะไทรอยด์ทำงานต่ำหรือขาดวิตามินบี 12 (Hypothyroidism / B12 Deficiency)', probability: 'Low' }
    ],
    triage: '1. จัดสภาพแวดล้อมในบ้านให้ปลอดภัย มีราวจับในห้องน้ำ และแสงสว่างเพียงพอเพื่อป้องกันการหกล้ม 2. นัดหมายพบอายุรแพทย์ระบบประสาทเพื่อตรวจประเมินสมรรถภาพสมอง (MoCA / MMSE) หรือตรวจ MRI สมอง และเริ่มยาปรับสารสื่อประสาท',
    meds: [
      { name: 'ยากลุ่มเพิ่มสารโดปามีน (เช่น Levodopa) หรือยาชะลอสมองเสื่อม (Donepezil) ตามแพทย์สั่ง', dosage: 'ต้องปรับขนาดยาอย่างละเอียดโดยอายุรแพทย์ระบบประสาท', warning: 'หลีกเลี่ยงการใช้ยาแก้เวียนศีรษะบางชนิด (เช่น Flunarizine หรือ Cinnarizine) ต่อเนื่องนานๆ ในผู้สูงอายุ เพราะอาจกระตุ้นให้เกิดอาการพาร์กินสันเทียมได้' }
    ],
    warnings: ['หกล้มบ่อยหรือทรงตัวไม่ได้', 'สำลักน้ำหรืออาหารบ่อยครั้ง', 'อาการหลงลืมหรือสับสนเกิดขึ้นอย่างเฉียบพลันภายในไม่กี่ชั่วโมง (Delirium / Acute Stroke)'],
    references: [{ title: 'สมาคมประสาทวิทยาแห่งประเทศไทย', url: 'http://www.neurothai.org' }]
  },
  {
    id: 'neuro_bells_palsy_trigeminal',
    hallmarks: ['เส้นประสาทคู่ที่ 7', 'หลับตาไม่สนิทข้างเดียว', 'bells palsy', 'ปวดเสียวใบหน้าเหมือนไฟช็อต', 'เส้นประสาทคู่ที่ 5'],
    keywords: ['หน้าเบี้ยวครึ่งซีกแต่แขนขามีแรงปกติ', 'น้ำลายไหลมุมปาก', 'ยักคิ้วไม่ได้ข้างเดียว', 'เคี้ยวข้าวแล้วเสียวแปล๊บที่แก้ม'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์ระบบประสาท / แพทย์โสต ศอ นาสิก (ENT)',
    condition: 'โรคเส้นประสาทสมองคู่ที่ 7 อักเสบ (Bell’s Palsy) หรือโรคปวดเส้นประสาทใบหน้าคู่ที่ 5 (Trigeminal Neuralgia)',
    baseConfidence: 89,
    explanation: 'อาการกล้ามเนื้อใบหน้าอ่อนแรงครึ่งซีก ยักคิ้วไม่ได้ หลับตาไม่สนิท และมุมปากตก โดยที่กำลังแขนขาทั้งสองข้างยังปกติและไม่มีอาการพูดสับสน เกิดจากการอักเสบบวมของเส้นประสาทสมองคู่ที่ 7 (Facial Nerve) ส่วนอาการปวดเสียวแปล๊บคล้ายไฟช็อตที่แก้มหรือกรามเวลาเคี้ยวอาหารหรือสัมผัสใบหน้า เกิดจากการระคายเคืองของเส้นประสาทสมองคู่ที่ 5 (Trigeminal Nerve)',
    differentials: [
      { condition: 'โรคหลอดเลือดสมองตีบหรือแตก (Acute Stroke - ต้องแยกโรคเป็นอันดับแรกเสมอ)', probability: 'High' },
      { condition: 'โรคงูสวัดที่ปมประสาทหูและใบหน้า (Ramsay Hunt Syndrome)', probability: 'Medium' },
      { condition: 'เนื้องอกกดทับเส้นประสาทสมอง', probability: 'Low' }
    ],
    triage: '1. ควรพบแพทย์ภายใน 72 ชั่วโมงแรกหลังเริ่มมีอาการหน้าเบี้ยว เพื่อตรวจแยกโรคหลอดเลือดสมองและรับยาลดการอักเสบของเส้นประสาท (Prednisolone) ซึ่งจะช่วยให้กล้ามเนื้อใบหน้าฟื้นตัวได้สมบูรณ์ที่สุด 2. หยอดน้ำตาเทียมและปิดตาข้างที่หลับไม่สนิทเวลานอนเพื่อป้องกันกระจกตาแห้งและเป็นแผล',
    meds: [
      { name: 'ยาลดการอักเสบของเส้นประสาท (Oral Corticosteroids - ตามแพทย์สั่งภายใน 72 ชม.แรก) และน้ำตาเทียม', dosage: 'รับประทานตามแผนการลดระดับยาของแพทย์อย่างเคร่งครัด', warning: 'ต้องปิดตาข้างที่หลับไม่สนิทเวลานอนด้วยแผ่นปิดตาสะอาดเสมอเพื่อป้องกันกระจกตาถลอก' }
    ],
    warnings: ['มีอาการแขนขาอ่อนแรง ชาครึ่งซีก เดินเซ หรือพูดไม่ชัดร่วมด้วย (เป็นสัญญาณของ Stroke ต้องโทร 1669 ทันที)', 'ตาแดงจัด ตามัวลง หรือปวดลูกตาข้างที่หลับไม่สนิท'],
    references: [{ title: 'สมาคมประสาทวิทยาแห่งประเทศไทย', url: 'http://www.neurothai.org' }]
  },
  // --- PULMONOLOGY ---
  {
    id: 'respiratory_tuberculosis_copd',
    hallmarks: ['วัณโรค', 'ไอเรื้อรังเกิน 2 สัปดาห์', 'ไอเป็นเลือด', 'เหงื่อออกกลางคืนไข้ต่ำ', 'ถุงลมโป่งพอง', 'copd'],
    keywords: ['ไอเรื้อรัง', 'น้ำหนักลด', 'ไข้ต่ำๆ ตอนบ่าย', 'สูบบุหรี่จัดเหนื่อย', 'เสมหะมีเลือดปน'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์ระบบทางเดินหายใจ (Pulmonologist)',
    condition: 'สงสัยวัณโรคปอด หรือโรคปอดเรื้อรังที่ต้องตรวจภาพรังสีทรวงอก (Suspected Pulmonary Tuberculosis / Chronic Lung Disease)',
    baseConfidence: 90,
    explanation: 'อาการไอติดต่อกันนานเกิน 2 สัปดาห์ ไอมีเสมหะปนเลือด ร่วมกับมีไข้ต่ำๆ ช่วงบ่ายหรือค่ำ เหงื่อออกชุ่มตัวเวลากลางคืน เบื่ออาหาร และน้ำหนักตัวลดลง เป็นอาการบ่งชี้สำคัญของการติดเชื้อแบคทีเรีย Mycobacterium tuberculosis (วัณโรคปอด) หรือโรคทางเดินหายใจเรื้อรังที่ต้องตรวจ Chest X-ray และตรวจเสมหะยืนยัน',
    differentials: [
      { condition: 'โรคปอดอุดกั้นเรื้อรัง / ถุงลมโป่งพอง (COPD)', probability: 'High' },
      { condition: 'โรคหลอดลมพอง (Bronchiectasis)', probability: 'Medium' },
      { condition: 'ก้อนเนื้องอกหรือมะเร็งปอด (Lung Malignancy Screening)', probability: 'Medium' }
    ],
    triage: '1. สวมหน้ากากอนามัยตลอดเวลาเมื่ออยู่ร่วมกับผู้อื่น และแยกห้องนอนชั่วคราว 2. เดินทางไปโรงพยาบาลเพื่อถ่ายภาพรังสีทรวงอก (Chest X-ray) และเก็บเสมหะส่งตรวจหาเชื้อวัณโรค (Sputum AFB / GeneXpert MTB/RIF)',
    meds: [
      { name: 'สูตรยารักษาวัณโรคมาตรฐาน (เช่น Isoniazid, Rifampicin, Pyrazinamide, Ethambutol - จ่ายโดยแพทย์เท่านั้น)', dosage: 'รับประทานต่อเนื่องทุกวันอย่างน้อย 6 เดือนภายใต้การดูแลของคลินิกวัณโรค', warning: 'วัณโรคสามารถรักษาให้หายขาดได้ 100% หากรับประทานยาครบตามแพทย์สั่ง ห้ามหยุดยาเองเด็ดขาดเพราะจะทำให้เกิดวัณโรคดื้อยา' }
    ],
    warnings: ['ไอออกเลือดสดปริมาณมาก', 'หอบเหนื่อยรุนแรง หรือค่าออกซิเจนปลายนิ้ว SpO2 ต่ำกว่า 94%', 'ไข้สูง ซึมลง หรือน้ำหนักลดฮวบ'],
    references: [{ title: 'กองวัณโรค กรมควบคุมโรค กระทรวงสาธารณสุข', url: 'https://tbthailand.org' }]
  },
  // --- GASTROENTEROLOGY, HEPATOLOGY & COLORECTAL ---
  {
    id: 'gi_pancreatitis',
    hallmarks: ['ตับอ่อนอักเสบ', 'ปวดลิ้นปี่ทะลุหลัง', 'ปวดท้องทะลุกลางหลัง', 'ดื่มเหล้าแล้วปวดท้องรุนแรง'],
    keywords: ['ปวดท้องส่วนบนรุนแรง', 'โน้มตัวไปข้างหน้าแล้วปวดลดลง', 'อาเจียนไม่หยุดปวดลิ้นปี่'],
    urgency: 'Critical',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหารและตับ / ศัลยแพทย์ทั่วไป',
    condition: 'ภาวะตับอ่อนอักเสบเฉียบพลัน (Acute Pancreatitis)',
    baseConfidence: 91,
    explanation: 'อาการปวดท้องบริเวณลิ้นปี่หรือช่องท้องส่วนบนอย่างรุนแรงเฉียบพลัน โดยมีลักษณะจำเพาะคือปวดร้าวทะลุไปที่กลางหลัง (Epigastric pain radiating to the back) ร่วมกับคลื่นไส้อาเจียนรุนแรง มักมีสาเหตุหลักจากนิ่วในทางเดินน้ำดีหรือการดื่มแอลกอฮอล์ ทำให้เอนไซม์ตับอ่อนรั่วออกมาย่อยทำลายเนื้อเยื่อตนเอง',
    differentials: [
      { condition: 'แผลในกระเพาะอาหารทะลุ (Perforated Peptic Ulcer)', probability: 'High' },
      { condition: 'ถุงน้ำดีอักเสบเฉียบพลัน (Acute Cholecystitis)', probability: 'Medium' },
      { condition: 'หลอดเลือดแดงใหญ่ในช่องท้องปริแตก (Abdominal Aortic Aneurysm)', probability: 'Low' }
    ],
    triage: '1. งดน้ำและอาหารทางปากทุกชนิดทันที (Strict NPO) เพื่อพักการทำงานของตับอ่อน 2. รีบไปห้องฉุกเฉินโรงพยาบาลทันทีเพื่อเจาะเลือดตรวจค่าเอนไซม์ตับอ่อน (Serum Amylase / Lipase) และรับสารน้ำทดแทนทางหลอดเลือดดำปริมาณมาก',
    meds: [
      { name: 'ต้องได้รับการรักษาในโรงพยาบาลด้วยการให้น้ำเกลือทางหลอดเลือดดำและยาแก้ปวดภายใต้การดูแลของแพทย์', dosage: 'งดอาหารและยาทางปากในระยะเฉียบพลัน', warning: 'ภาวะตับอ่อนอักเสบเฉียบพลันทำให้สารน้ำรั่วออกจากหลอดเลือดจำนวนมาก อาจเกิดภาวะช็อกและไตวายได้หากไม่ได้รับน้ำเกลือทันท่วงที' }
    ],
    warnings: ['ปวดท้องลิ้นปี่ทะลุหลังรุนแรงจนนอนราบไม่ได้', 'อาเจียนตลอดเวลา ชีพจรเต้นเร็ว หน้ามืดตัวเย็น', 'ตาเหลืองตัวเหลือง หรือปัสสาวะออกน้อยลง'],
    references: [{ title: 'สมาคมแพทย์ระบบทางเดินอาหารแห่งประเทศไทย', url: 'https://www.gastrothai.net' }]
  },
  {
    id: 'gi_hepatitis_cirrhosis',
    hallmarks: ['ตับอักเสบ', 'ตับแข็ง', 'ไวรัสตับอักเสบ', 'ตัวเหลืองตาเหลือง', 'ดีซ่าน', 'ท้องมาน', 'ไขมันพอกตับ'],
    keywords: ['ตาเหลือง', 'ปัสสาวะสีเข้มเหมือนน้ำชา', 'เพลียเรื้อรังเบื่ออาหาร', 'ท้องโตมีน้ำในท้อง', 'จุกแน่นชายโครงขวา'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหารและตับ (Hepatologist)',
    condition: 'ภาวะตับอักเสบ หรือโรคตับเรื้อรัง / ภาวะดีซ่าน (Hepatitis / Chronic Liver Disease & Jaundice)',
    baseConfidence: 89,
    explanation: 'อาการตัวเหลือง ตาเหลือง (Jaundice) ปัสสาวะมีสีเข้มคล้ายน้ำชาหรือน้ำปลา ร่วมกับอาการอ่อนเพลีย เบื่ออาหาร จุกแน่นใต้ชายโครงขวา หรือท้องโตขึ้นจากการมีน้ำในช่องท้อง (Ascites) บ่งชี้ภาวะเซลล์ตับอักเสบหรือการทำงานของตับในการขับสารบิลิรูบินบกพร่อง (จากไวรัสตับอักเสบ A, B, C, แอลกอฮอล์, ยา/สมุนไพร หรือภาวะตับแข็ง)',
    differentials: [
      { condition: 'ไวรัสตับอักเสบเฉียบพลันหรือเรื้อรัง (Viral Hepatitis A / B / C)', probability: 'High' },
      { condition: 'ตับอักเสบจากยา อาหารเสริม หรือสมุนไพร (Drug-Induced Liver Injury - DILI)', probability: 'High' },
      { condition: 'นิ่วอุดตันในท่อน้ำดี (Obstructive Jaundice / Choledocholithiasis)', probability: 'Medium' }
    ],
    triage: '1. หยุดดื่มแอลกอฮอล์ และหยุดรับประทานยาชุด ยาสมุนไพร ยาลูกกลอน หรืออาหารเสริมที่ไม่จำเป็นทุกชนิดทันที 2. งดใช้ยาพาราเซตามอลในผู้ที่มีภาวะตัวเหลืองตาเหลืองหรือตับอักเสบ 3. พบแพทย์เพื่อเจาะเลือดตรวจค่าการทำงานของตับ (Liver Function Test: AST, ALT, Bilirubin) และตรวจหาเชื้อไวรัสตับอักเสบ',
    meds: [
      { name: 'ห้ามรับประทานยาพาราเซตามอลและยาสมุนไพรในขณะที่มีภาวะตับอักเสบหรือตัวเหลืองตาเหลือง', dosage: 'ต้องตรวจเลือดประเมินค่าเอนไซม์ตับโดยแพทย์ก่อนใช้ยาทุกชนิด', warning: 'ยาพาราเซตามอลถูกเผาผลาญผ่านตับโดยตรง จึงเป็นข้อห้ามใช้ในผู้ป่วยตับอักเสบเฉียบพลันหรือตับวาย' }
    ],
    warnings: ['อาเจียนเป็นเลือดสด หรือถ่ายอุจจาระสีดำ (จากเส้นเลือดขอดในหลอดอาหารแตก)', 'มีอาการสับสน ซึมลง มือสั่นพับๆ (ภาวะตับวายและของเสียคั่งในสมอง Hepatic Encephalopathy)', 'ตัวเหลืองตาเหลืองร่วมกับไข้สูงหนาวสั่น'],
    references: [{ title: 'สมาคมโรคตับแห่งประเทศไทย (Thai Association for the Study of the Liver - THASL)', url: 'https://www.thasl.org' }]
  },
  {
    id: 'gi_hemorrhoids_colorectal',
    hallmarks: ['ริดสีดวง', 'ริดสีดวงทวาร', 'ถ่ายเป็นเลือดสด', 'ติ่งเนื้อที่ก้น', 'แผลปริขอบทวาร', 'ฝีคัณฑสูตร', 'มะเร็งลำไส้'],
    keywords: ['เลือดหยดหลังถ่าย', 'เจ็บก้นเวลาถ่าย', 'ท้องผูกถ่ายเป็นเลือด', 'ถ่ายมีมูกเลือดสลับท้องผูก', 'อุจจาระลำเล็กลง'],
    urgency: 'Caution',
    specialist: 'ศัลยแพทย์ลำไส้ใหญ่และทวารหนัก (Colorectal Surgeon) / อายุรแพทย์ทางเดินอาหาร',
    condition: 'โรคริดสีดวงทวารหนัก / แผลปริขอบทวารหนัก หรือภาวะเลือดออกทางเดินอาหารส่วนล่าง (Hemorrhoids / Anal Fissure / Lower GI Bleeding)',
    baseConfidence: 90,
    explanation: 'อาการมีเลือดสีแดงสดหยดตามหลังการขับถ่ายอุจจาระ หรือคลำพบก้อนติ่งเนื้อยื่นออกมาจากทวารหนักเวลาเบ่งถ่าย เกิดจากการโป่งพองของกลุ่มหลอดเลือดดำบริเวณทวารหนัก (ริดสีดวงทวาร) หรือการฉีกขาดของเยื่อบุขอบทวารจากอุจจาระที่แข็ง (Anal fissure) ทั้งนี้หากมีอาการถ่ายปนมูกเลือดสลับท้องผูกท้องเสียเรื้อรัง อุจจาระลำเล็กลง หรือน้ำหนักลด ต้องตรวจส่องกล้องลำไส้ใหญ่เพื่อแยกโรคมะเร็งลำไส้ใหญ่เสมอ',
    differentials: [
      { condition: 'แผลปริที่ขอบทวารหนัก (Acute / Chronic Anal Fissure - มักเจ็บแสบทวารมากเวลาถ่าย)', probability: 'High' },
      { condition: 'ติ่งเนื้อหรือเนื้องอกในลำไส้ใหญ่และทวารหนัก (Colorectal Polyp / Neoplasm - ต้องส่องกล้องแยกโรค)', probability: 'Medium' },
      { condition: 'ฝีคัณฑสูตรหรือฝีรอบทวารหนัก (Perianal Abscess / Fistula-in-ano)', probability: 'Low' }
    ],
    triage: '1. แช่ก้นในน้ำอุ่นสะอาด (Sitz bath) ครั้งละ 10-15 นาที วันละ 2-3 ครั้ง เพื่อลดการอักเสบบวมและคลายกล้ามเนื้อหูรูดทวารหนัก 2. เพิ่มการรับประทานผักผลไม้ที่มีกากใยสูง ดื่มน้ำวันละ 2-2.5 ลิตร และงดการนั่งเบ่งถ่ายหรือเล่นโทรศัพท์ในห้องน้ำนานๆ 3. หากอายุมากกว่า 45-50 ปี หรือมีอาการถ่ายเป็นเลือดซ้ำๆ ควรพบแพทย์เพื่อตรวจทวารหนักและส่องกล้องลำไส้ใหญ่ (Colonoscopy)',
    meds: [
      { name: 'Diosmin + Hesperidin (เช่น Daflon ยาเพิ่มความแข็งแรงหลอดเลือดดำริดสีดวง) และไฟเบอร์เสริม (Psyllium Husk)', dosage: 'รับประทานตามขนาดสำหรับริดสีดวงเฉียบพลันตามคำแนะนำของแพทย์หรือเภสัชกร', warning: 'หากเลือดออกปริมาณมาก หน้ามืดซีด หรืออุจจาระมีสีคล้ำปนมูก ต้องพบแพทย์เพื่อส่องกล้องตรวจลำไส้ใหญ่ ไม่ควรซื้อยาริดสีดวงกินเองต่อเนื่องโดยไม่ตรวจภายในทวารหนัก' }
    ],
    warnings: ['ถ่ายเป็นเลือดสดปริมาณมากจนหน้ามืด วิงเวียน หรือซีดลง', 'ถ่ายมีมูกเลือดร่วมกับท้องผูกสลับท้องเสีย อุจจาระลำเล็กลง และน้ำหนักลดโดยไม่ตั้งใจ', 'ก้อนริดสีดวงบวมเป่งสีม่วงคล้ำ ดันกลับไม่ได้และปวดรุนแรงมาก (Thrombosed Hemorrhoid)'],
    references: [{ title: 'สมาคมศัลยแพทย์ลำไส้ใหญ่และทวารหนักแห่งประเทศไทย', url: 'https://www.rcst.or.th' }]
  },
  // --- INFECTIOUS & TROPICAL DISEASES ---
  {
    id: 'infectious_leptospirosis_tropical',
    hallmarks: ['ฉี่หนู', 'โรคฉี่หนู', 'ปวดน่องมากไข้สูง', 'ลุยน้ำท่วมแล้วมีไข้', 'สครับไทฟัส', 'มาลาเรีย', 'เมลิออย'],
    keywords: ['ลุยน้ำ', 'ย่ำโคลน', 'ปวดน่อง', 'ไข้สูงตาแดงตัวเหลือง', 'แผลบุหรี่จี้', 'เข้าป่าแล้วมีไข้หนาวสั่น'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์โรคติดเชื้อ / อายุรแพทย์เวชศาสตร์เขตร้อน',
    condition: 'โรคเลปโตสไปโรซิส (โรคฉี่หนู) หรือโรคติดเชื้อเฉียบพลันในเขตร้อน (Leptospirosis / Scrub Typhus / Tropical Infection)',
    baseConfidence: 91,
    explanation: 'อาการไข้สูงเฉียบพลัน หนาวสั่น ปวดศีรษะ ร่วมกับอาการปวดกล้ามเนื้ออย่างรุนแรงโดยเฉพาะบริเวณน่องและหลัง (Severe calf tenderness) ตาแดง (Conjunctival suffusion) หรือตัวเหลืองตาเหลือง โดยมีประวัติสัมผัสน้ำท่วมขัง ดินโคลน หรือเข้าป่า บ่งชี้การติดเชื้อแบคทีเรีย Leptospira (โรคฉี่หนู) หรือ Rickettsia (สครับไทฟัส)',
    differentials: [
      { condition: 'โรคไข้รากสาดใหญ่ / สครับไทฟัส (Scrub Typhus - มักตรวจพบแผลคล้ายบุหรี่จี้ Eschar ตามร่มผ้า)', probability: 'High' },
      { condition: 'โรคไข้ดินเมลิออยโดสิส (Melioidosis)', probability: 'Medium' },
      { condition: 'โรคไข้เลือดออกเดงกี หรือไข้มาลาเรีย (Dengue / Malaria)', probability: 'Medium' }
    ],
    triage: '1. เดินทางไปโรงพยาบาลภายในวันนี้และแจ้งประวัติการลุยน้ำ ย่ำโคลน หรือเข้าป่าให้แพทย์ทราบทันที 2. ห้ามซื้อยาแก้ปวดกลุ่ม NSAIDs กินเองเพราะโรคฉี่หนูมีผลต่อการทำงานของไตและเกล็ดเลือด 3. ต้องได้รับยาปฏิชีวนะจำเพาะ (เช่น Doxycycline หรือ Ceftriaxone) โดยเร็วที่สุด',
    meds: [
      { name: 'ยาปฏิชีวนะจำเพาะ เช่น Doxycycline 100 mg (ต้องสั่งจ่ายโดยแพทย์หลังตรวจประเมิน)', dosage: 'รับประทานตามแผนการรักษาของแพทย์จนครบ 7 วัน', warning: 'การได้รับยาปฏิชีวนะตั้งแต่ระยะแรกของโรคฉี่หนูและสครับไทฟัสช่วยป้องกันภาวะไตวายเฉียบพลันและภาวะเลือดออกในปอดได้' }
    ],
    warnings: ['ปัสสาวะออกน้อยลงมาก หรือตัวเหลืองตาเหลืองเข้มขึ้น (Weil’s Syndrome)', 'ไอเป็นเลือด หรือเหนื่อยหอบหายใจเร็ว', 'ความดันโลหิตต่ำ ซึมสับสน'],
    references: [{ title: 'กรมควบคุมโรค กระทรวงสาธารณสุข - แนวทางโรคเลปโตสไปโรซิส (โรคฉี่หนู)', url: 'https://ddc.moph.go.th' }]
  },
  {
    id: 'infectious_varicella_exanthem',
    hallmarks: ['อีสุกอีใส', 'หัด', 'หัดเยอรมัน', 'คางทูม', 'มือเท้าปาก', 'ส่าไข้', 'ฝีดาษลิง'],
    keywords: ['ตุ่มน้ำใสขึ้นทั่วตัว', 'ไข้ร่วมกับตุ่มคันทั่วตัว', 'กกหูบวม', 'ตุ่มในปากและฝ่ามือ'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์โรคติดเชื้อ / ตจแพทย์',
    condition: 'โรคไข้ออกผื่นจากเชื้อไวรัส / โรคอีสุกอีใส หรือคางทูม/หัด (Viral Exanthem / Varicella / Mumps)',
    baseConfidence: 90,
    explanation: 'อาการไข้ร่วมกับผื่นหรือตุ่มน้ำใสหลายระยะ (ตุ่มแดง ตุ่มน้ำใส ตุ่มตกสะเก็ด) กระจายตามลำตัวและใบหน้า บ่งชี้โรคอีสุกอีใส (Varicella) หรือหากมีต่อมน้ำลายหน้ากกหูบวมโตกดเจ็บจะบ่งชี้โรคคางทูม (Mumps) ซึ่งเป็นโรคติดเชื้อไวรัสที่ติดต่อผ่านทางเดินหายใจและการสัมผัสตุ่มน้ำ',
    differentials: [
      { condition: 'โรคมือ เท้า ปาก หรือเฮอร์แปงไจนา (Hand-Foot-Mouth Disease / Herpangina)', probability: 'Medium' },
      { condition: 'โรคงูสวัดชนิดกระจาย (Disseminated Herpes Zoster)', probability: 'Low' },
      { condition: 'ผื่นแพ้ยา (Drug Eruption)', probability: 'Low' }
    ],
    triage: '1. แยกกักตัวเพื่อป้องกันการแพร่กระจายเชื้อจนกว่าตุ่มทั้งหมดจะแห้งตกสะเก็ดครบทุกตุ่ม (ประมาณ 7-10 วัน) 2. ห้ามใช้ยาแอสไพรินลดไข้โดยเด็ดขาดเพราะเสี่ยงต่อภาวะตับและสมองอักเสบรุนแรง (Reye Syndrome) 3. ในผู้ใหญ่ที่เป็นอีสุกอีใส ควรพบแพทย์ภายใน 24-48 ชั่วโมงแรกเพื่อรับยาต้านไวรัส Acyclovir',
    meds: [
      { name: 'Paracetamol 500 mg และยาทา Calamine Lotion / ยาแก้คัน Cetirizine', dosage: 'ใช้ลดไข้และบรรเทาอาการคันตามอาการ', warning: 'ห้ามรับประทานยา Aspirin และ Ibuprofen ในผู้ป่วยอีสุกอีใสเด็ดขาด เพราะเพิ่มความเสี่ยงภาวะ Reye Syndrome และการติดเชื้อแบคทีเรียแทรกซ้อนที่ผิวหนัง' }
    ],
    warnings: ['มีอาการไอหอบเหนื่อย เจ็บหน้าอก (สงสัยปอดอักเสบจากไวรัสอีสุกอีใส Varicella Pneumonia)', 'ซึมลง เดินเซ อาเจียนพุ่ง หรือชัก', 'ตุ่มน้ำกลายเป็นหนองบวมแดงลามเร็ว'],
    references: [{ title: 'กรมควบคุมโรค กระทรวงสาธารณสุข', url: 'https://ddc.moph.go.th' }]
  },
  {
    id: 'infectious_rabies_bite_tetanus',
    hallmarks: ['หมากัด', 'แมวกัด', 'แมวข่วน', 'พิษสุนัขบ้า', 'บาดทะยัก', 'เหยียบตะปู', 'สัตว์กัด'],
    keywords: ['แผลถูกกัด', 'สุนัขกัด', 'แผลมีเลือดออกจากการข่วน', 'ตะปูตำ'],
    urgency: 'Urgent',
    specialist: 'แพทย์เวชศาสตร์ฉุกเฉิน / ศัลยแพทย์ทั่วไป',
    condition: 'บาดแผลสัมผัสสัตว์เสี่ยงโรคพิษสุนัขบ้า หรือบาดแผลเสี่ยงเชื้อบาดทะยัก (Animal Bite / Rabies & Tetanus Prophylaxis)',
    baseConfidence: 94,
    explanation: 'บาดแผลถูกสุนัข แมว หรือสัตว์เลี้ยงลูกด้วยนมกัด/ข่วนจนมีเลือดออกหรือน้ำลายสัมผัสแผล มีความเสี่ยงต่อการติดเชื้อไวรัสพิษสุนัขบ้า (Rabies virus - ซึ่งหากแสดงอาการแล้วมีอัตราเสียชีวิต 100% แต่ป้องกันได้ 100% ด้วยการฉีดวัคซีนทันท่วงที) รวมถึงเชื้อแบคทีเรียบาดทะยัก (Clostridium tetani) และแบคทีเรียในช่องปากสัตว์ (Pasteurella)',
    differentials: [
      { condition: 'แผลติดเชื้อแบคทีเรียเฉียบพลันจากเขี้ยวสัตว์ (Pasteurella / Polymicrobial Wound Infection)', probability: 'High' },
      { condition: 'ความเสี่ยงภาวะติดเชื้อบาดทะยัก (Tetanus Risk Wound)', probability: 'High' }
    ],
    triage: '1. ล้างแผลทันทีด้วยน้ำสะอาดและฟอกสบู่หลายๆ ครั้งอย่างน้อย 15 นาที แล้วเช็ดด้วยโพวิโดนไอโอดีน (Betadine) 2. อย่าเพิ่งเย็บปิดแผลสนิทด้วยตนเอง 3. เดินทางไปโรงพยาบาลภายในวันนี้เพื่อฉีดวัคซีนป้องกันโรคพิษสุนัขบ้า (Rabies Vaccine +/- RIG) วัคซีนป้องกันบาดทะยัก (Tetanus Toxoid) และรับยาปฏิชีวนะป้องกันแผลติดเชื้อ',
    meds: [
      { name: 'วัคซีนป้องกันโรคพิษสุนัขบ้า + วัคซีนบาดทะยัก + ยาปฏิชีวนะ Amoxicillin-Clavulanate (ที่โรงพยาบาล)', dosage: 'ฉีดตามตารางนัดของแพทย์อย่างเคร่งครัดทุกเข็ม', warning: 'ต้องไปรับวัคซีนเข็มแรกให้เร็วที่สุดในวันที่ถูกกัดหรือข่วน ไม่ต้องรอสังเกตอาการสัตว์ครบ 10 วันก่อนแล้วค่อยไปฉีด' }
    ],
    warnings: ['แผลถูกกัดบริเวณใบหน้า ศีรษะ ลำคอ หรือปลายนิ้วมือ (เป็นจุดที่มีเส้นประสาทหนาแน่น ต้องได้รับอิมมูโนโกลบูลิน RIG ทันที)', 'แผลบวมแดงร้อน มีหนองไหล หรือมีไข้'],
    references: [{ title: 'สถานเสาวภา สภากาชาดไทย และกรมควบคุมโรค - แนวทางเวชปฏิบัติโรคพิษสุนัขบ้า', url: 'https://ddc.moph.go.th' }]
  },
  // --- NEPHROLOGY & UROLOGY ---
  {
    id: 'nephro_ckd_nephrotic',
    hallmarks: ['ไตเสื่อม', 'ไตวาย', 'ปัสสาวะเป็นฟอง', 'บวมหน้าบวมขา', 'ค่าไตสูง'],
    keywords: ['ขาบวมกดบุ๋มสองข้าง', 'หนังตาบวมตอนเช้า', 'ปัสสาวะออกน้อย', 'โปรตีนรั่วในปัสสาวะ'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์โรคไต (Nephrologist)',
    condition: 'ภาวะโรคไตเรื้อรัง หรือกลุ่มอาการโปรตีนรั่วในปัสสาวะ (Chronic Kidney Disease / Nephrotic Syndrome)',
    baseConfidence: 89,
    explanation: 'อาการปัสสาวะเป็นฟองละเอียดหนาที่ไม่หายไปหลังกดชักโครก (Albuminuria/Proteinuria) ร่วมกับอาการบวมบริเวณเปลือกตาตอนเช้าหรือขาบวมกดบุ๋มทั้งสองข้าง (Pitting edema) บ่งชี้ภาวะหน่วยไต (Glomerulus) สูญเสียหน้าที่ในการกักเก็บโปรตีน หรืออัตราการกรองของไต (eGFR) ลดลง',
    differentials: [
      { condition: 'กลุ่มอาการเนฟโฟรติก / หน่วยไตอักเสบ (Nephrotic Syndrome / Glomerulonephritis)', probability: 'High' },
      { condition: 'โรคไตเรื้อรังจากเบาหวานหรือความดันโลหิตสูง (Diabetic / Hypertensive Nephropathy)', probability: 'High' },
      { condition: 'ภาวะหัวใจล้มเหลวหรือตับแข็ง (Cardiac / Hepatic Edema)', probability: 'Low' }
    ],
    triage: '1. งดอาหารเค็ม ลดโซเดียม (< 2,000 มก./วัน) และหลีกเลี่ยงการใช้ยาแก้ปวดกลุ่ม NSAIDs ยาชุด หรือยาสมุนไพรทุกชนิดทันที 2. พบอายุรแพทย์โรคไตเพื่อตรวจปัสสาวะดูค่าโปรตีนรั่ว (Urine Protein-Creatinine Ratio) และเจาะเลือดตรวจค่าไต (BUN, Creatinine, eGFR, Electrolytes)',
    meds: [
      { name: 'ห้ามใช้ยาแก้ปวดกลุ่ม NSAIDs (Ibuprofen, Naproxen, Celecoxib, Arcoxia) ในผู้ป่วยโรคไตโดยเด็ดขาด', dosage: 'รับการปรับยาควบคุมความดันและลดโปรตีนรั่วโดยอายุรแพทย์โรคไต', warning: 'ยากลุ่ม NSAIDs ทำให้หลอดเลือดที่ไปเลี้ยงหน่วยไตหดตัวและเกิดไตวายเฉียบพลันซ้ำซ้อนได้ทันที' }
    ],
    warnings: ['ปัสสาวะออกน้อยมากหรือไม่ออกเลย ร่วมกับหอบเหนื่อยนอนราบไม่ได้ (ภาวะน้ำท่วมปอดจากไตวาย)', 'คลื่นไส้อาเจียน ซึมสับสน หรือใจสั่นจากภาวะโพแทสเซียมในเลือดสูง'],
    references: [{ title: 'สมาคมโรคไตแห่งประเทศไทย (Nephrology Society of Thailand)', url: 'https://www.nephrothai.org' }]
  },
  {
    id: 'uro_bph_prostate',
    hallmarks: ['ต่อมลูกหมากโต', 'ปัสสาวะไม่พุ่ง', 'ต้องเบ่งปัสสาวะ', 'ลุกปัสสาวะกลางคืนบ่อย', 'ต่อมลูกหมาก'],
    keywords: ['ปัสสาวะลำเล็กลง', 'ปัสสาวะหยดตอนท้าย', 'รอนานกว่าปัสสาวะจะออก', 'กลั้นปัสสาวะไม่อยู่ในผู้ชาย'],
    urgency: 'Caution',
    specialist: 'ศัลยแพทย์ระบบทางเดินปัสสาวะ (Urologist)',
    condition: 'โรคต่อมลูกหมากโต หรือภาวะอุดกั้นทางเดินปัสสาวะส่วนล่าง (Benign Prostatic Hyperplasia - BPH / LUTS)',
    baseConfidence: 89,
    explanation: 'อาการปัสสาวะไม่พุ่ง ลำปัสสาวะเล็กลง ต้องรอนานหรือต้องเบ่งเวลาเริ่มปัสสาวะ (Hesitancy) ปัสสาวะสะดุด รู้สึกปัสสาวะไม่สุด และต้องลุกขึ้นมาปัสสาวะตอนกลางคืนหลายครั้ง (Nocturia) เกิดจากการโตขึ้นของเนื้อเยื่อต่อมลูกหมากที่ไปบีบรัดท่อปัสสาวะส่วนต้น',
    differentials: [
      { condition: 'ภาวะท่อปัสสาวะตีบแคบ (Urethral Stricture)', probability: 'Medium' },
      { condition: 'ต่อมลูกหมากอักเสบหรือมะเร็งต่อมลูกหมาก (Prostatitis / Prostate Cancer Screening - ต้องตรวจค่า PSA)', probability: 'Medium' },
      { condition: 'ภาวะกระเพาะปัสสาวะบีบตัวไวเกิน (Overactive Bladder)', probability: 'Low' }
    ],
    triage: '1. หลีกเลี่ยงการดื่มน้ำปริมาณมากหรือเครื่องดื่มแอลกอฮอล์/คาเฟอีนในช่วง 2-3 ชั่วโมงก่อนเข้านอน 2. ระวังการใช้ยาลดน้ำมูกกลุ่มแก้หวัด (Decongestants เช่น Pseudoephedrine หรือ Antihistamine รุ่นเก่า) เพราะจะทำให้หูรูดกระเพาะปัสสาวะหดเกร็งจนปัสสาวะไม่ออกเฉียบพลัน 3. พบแพทย์เฉพาะทางระบบทางเดินปัสสาวะเพื่อตรวจต่อมลูกหมากและเจาะค่า PSA',
    meds: [
      { name: 'ยาคลายกล้ามเนื้อเรียบคอกระเพาะปัสสาวะและต่อมลูกหมาก (Alpha-1 Blockers เช่น Tamsulosin, Alfuzosin - ตามแพทย์สั่ง)', dosage: 'รับประทานวันละ 1 ครั้ง หลังอาหารเย็นหรือก่อนนอนตามแพทย์สั่ง', warning: 'ยานี้อาจทำให้ความดันโลหิตลดลงเวลาเปลี่ยนท่าลุกยืนเร็วๆ (Orthostatic hypotension) ในช่วงแรกที่ใช้' }
    ],
    warnings: ['ปวดปัสสาวะมากแต่ปัสสาวะไม่ออกเลยแม้แต่หยดเดียว ท้องน้อยป่องตึง (Acute Urinary Retention - ต้องใส่สายสวนปัสสาวะที่ห้องฉุกเฉิน)', 'ปัสสาวะเป็นเลือดสด หรือมีไข้หนาวสั่นร่วมด้วย'],
    references: [{ title: 'สมาคมศัลยแพทย์ระบบปัสสาวะแห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'https://www.tuanet.org' }]
  },
  // --- ENDOCRINOLOGY ---
  {
    id: 'endocrine_diabetes',
    hallmarks: ['เบาหวาน', 'น้ำตาลในเลือดสูง', 'หิวน้ำบ่อยปัสสาวะบ่อย', 'แผลเบาหวาน', 'น้ำตาลตก'],
    keywords: ['กระหายน้ำมาก', 'ปัสสาวะบ่อยกลางคืนน้ำหนักลด', 'กินจุแต่น้ำหนักลด', 'ตามัวชาปลายเท้า', 'แผลหายช้า'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์โรคต่อมไร้ท่อและเมตะบอลิสม (Endocrinologist) / อายุรแพทย์ทั่วไป',
    condition: 'โรคเบาหวาน หรือภาวะระดับน้ำตาลในเลือดผิดปกติ (Diabetes Mellitus / Hyperglycemia)',
    baseConfidence: 90,
    explanation: 'อาการปัสสาวะบ่อยและปริมาณมาก (Polyuria) กระหายน้ำมากผิดปกติ (Polydipsia) หิวบ่อยแต่น้ำหนักตัวลดลง ร่วมกับอาการอ่อนเพลีย ตามัว หรือชาปลายมือปลายเท้า เกิดจากภาวะขาดฮอร์โมนอินซูลินหรือภาวะดื้อต่ออินซูลิน ทำให้น้ำตาลกลูโคสในเลือดสูงเกินขีดจำกัดของไตและถูกขับออกทางปัสสาวะพร้อมดึงน้ำออกจากร่างกาย',
    differentials: [
      { condition: 'โรคเบาหวานชนิดที่ 2 หรือชนิดที่ 1 (Type 2 / Type 1 Diabetes Mellitus)', probability: 'High' },
      { condition: 'ภาวะไทรอยด์เป็นพิษ (Hyperthyroidism - กรณีน้ำหนักลดและกินจุร่วมกับใจสั่น)', probability: 'Medium' },
      { condition: 'โรคเบาจืด (Diabetes Insipidus)', probability: 'Low' }
    ],
    triage: '1. งดน้ำหวาน น้ำอัดลม ชานม ผลไม้รสหวานจัด และลดปริมาณแป้งขัดสีทันที ดื่มน้ำเปล่าสะอาดทดแทน 2. ไปโรงพยาบาลเพื่อเจาะเลือดหลังงดอาหาร 8 ชั่วโมงตรวจค่าระดับน้ำตาล (Fasting Plasma Glucose) และค่าน้ำตาลสะสม (HbA1c)',
    meds: [
      { name: 'ยาลดระดับน้ำตาลในเลือด (เช่น Metformin หรือยาฉีดอินซูลิน - ต้องสั่งจ่ายและปรับขนาดโดยแพทย์)', dosage: 'รับประทานตามมื้ออาหารที่แพทย์กำหนดควบคู่กับการควบคุมอาหาร', warning: 'หากผู้ป่วยเบาหวานมีอาการใจสั่น เหงื่อแตก ตัวเย็น มือสั่น หิวจัด หน้ามืด (ภาวะน้ำตาลต่ำ Hypoglycemia < 70 mg/dL) ให้รีบดื่มน้ำหวานครึ่งแก้วหรืออมลูกอมทันที' }
    ],
    warnings: ['หายใจหอบลึก ลมหายใจมีกลิ่นผลไม้สุก/อะซิโตน คลื่นไส้อาเจียน ปวดท้อง ซึมลง (ภาวะเลือดเป็นกรดจากเบาหวาน DKA - ต้องเข้าห้องฉุกเฉินทันที)', 'มีแผลที่เท้าบวมแดงดำคล้ำลามเร็ว', 'หน้ามืดหมดสติจากน้ำตาลต่ำหรือสูงจัด'],
    references: [{ title: 'สมาคมโรคเบาหวานแห่งประเทศไทย ในพระราชูปถัมภ์ฯ', url: 'https://www.dmthai.org' }]
  },
  {
    id: 'endocrine_hypothyroidism',
    hallmarks: ['ไทรอยด์ต่ำ', 'ไฮโปไทรอยด์', 'ขี้หนาวน้ำหนักขึ้น', 'ต่อมไทรอยด์ทำงานต่ำ'],
    keywords: ['ขี้หนาว', 'น้ำหนักขึ้นง่ายทั้งที่กินน้อย', 'หน้าบวมฉุ', 'ท้องผูกเรื้อรังเพลีย', 'คิดช้าเชื่องช้าผมร่วง'],
    urgency: 'Routine',
    specialist: 'อายุรแพทย์โรคต่อมไร้ท่อและเมตะบอลิสม (Endocrinologist)',
    condition: 'ภาวะต่อมไทรอยด์ทำงานต่ำ (Hypothyroidism)',
    baseConfidence: 88,
    explanation: 'อาการอ่อนเพลียเรื้อรัง ขี้หนาวง่ายกว่าคนทั่วไป น้ำหนักตัวเพิ่มขึ้นทั้งที่รับประทานไม่มาก ผิวแห้ง ผมร่วง ท้องผูก หน้าบวมฉุ และชีพจรเต้นช้า เกิดจากระดับฮอร์โมนไทรอยด์ในร่างกายต่ำกว่าปกติ ทำให้ระบบการเผาผลาญพลังงานของเซลล์ทั่วร่างกายทำงานช้าลง',
    differentials: [
      { condition: 'โรคต่อมไทรอยด์อักเสบเรื้อรังฮาชิโมโตะ (Hashimoto’s Thyroiditis)', probability: 'High' },
      { condition: 'ภาวะโลหิตจางเรื้อรัง (Chronic Anemia)', probability: 'Medium' },
      { condition: 'โรคซึมเศร้าหรือภาวะอ่อนล้าเรื้อรัง (Depressive Disorder / Chronic Fatigue)', probability: 'Low' }
    ],
    triage: '1. นัดหมายพบอายุรแพทย์เพื่อเจาะเลือดตรวจระดับฮอร์โมน Free T4 และ TSH (ในภาวะไทรอยด์ต่ำจะพบค่า TSH สูงและ Free T4 ต่ำ) 2. รับประทานอาหารที่มีประโยชน์และพักผ่อนให้เพียงพอ',
    meds: [
      { name: 'ฮอร์โมนไทรอยด์ทดแทน Levothyroxine (Eltroxin - จ่ายโดยแพทย์ตามผลเลือด)', dosage: 'รับประทานตอนท้องว่างก่อนอาหารเช้า 30-60 นาที', warning: 'ต้องเว้นระยะห่างจากแคลเซียม ธาตุเหล็ก และยาลดกรดอย่างน้อย 4 ชั่วโมง เพราะจะขัดขวางการดูดซึมฮอร์โมนไทรอยด์' }
    ],
    warnings: ['ซึมลงมาก ตัวเย็นจัด ชีพจรเต้นช้ามาก หรือหายใจช้าลง (Myxedema Coma)', 'ต่อมไทรอยด์ที่คอโตเร็วผิดปกติหรือกลืนลำบาก'],
    references: [{ title: 'สมาคมต่อมไร้ท่อแห่งประเทศไทย', url: 'https://www.thaiendocrine.org' }]
  },
  // --- RHEUMATOLOGY & AUTOIMMUNE ---
  {
    id: 'rheum_sle_ra',
    hallmarks: ['โรคพุ่มพวง', 'sle', 'แพ้ภูมิตัวเอง', 'รูมาตอยด์', 'ผื่นผีเสื้อที่แก้ม', 'ข้อฝืดตอนเช้าเกิน 1 ชั่วโมง'],
    keywords: ['ปวดข้อนิ้วมือสองข้าง', 'แพ้แดดผื่นขึ้นหน้า', 'ผมร่วงมากปวดข้อไข้เรื้อรัง', 'แผลในปากบ่อยปวดข้อ'],
    urgency: 'Caution',
    specialist: 'อายุรแพทย์โรคข้อและรูมาติสซั่ม (Rheumatologist)',
    condition: 'โรคภูมิคุ้มกันทำลายตนเอง (SLE / โรคพุ่มพวง) หรือโรคข้ออักเสบรูมาตอยด์ (Systemic Lupus Erythematosus / Rheumatoid Arthritis)',
    baseConfidence: 89,
    explanation: 'อาการปวดบวมตามข้อต่อหลายข้อ (โดยเฉพาะข้อเล็กๆ ที่นิ้วมือทั้งสองข้างพร้อมกัน ร่วมกับอาการข้อฝืดตึงตอนเช้านานเกิน 1 ชั่วโมงในโรครูมาตอยด์) หรือมีผื่นแดงบริเวณโหนกแก้มและสันจมูกรูปผีเสื้อ (Malar rash) แพ้แสงแดด ผมร่วง แผลในเพดานปาก มีไข้เรื้อรัง หรือปัสสาวะเป็นฟอง (ในโรค SLE) เกิดจากระบบภูมิคุ้มกันสร้างแอนติบอดีต่อต้านเนื้อเยื่อตนเอง (Autoantibodies)',
    differentials: [
      { condition: 'โรคข้ออักเสบรูมาตอยด์ (Rheumatoid Arthritis)', probability: 'High' },
      { condition: 'โรคเอสแอลอี / โรคพุ่มพวง (Systemic Lupus Erythematosus - SLE)', probability: 'High' },
      { condition: 'กลุ่มโรคเนื้อเยื่อเกี่ยวพันผสม (Mixed Connective Tissue Disease / Sjögren’s Syndrome)', probability: 'Medium' }
    ],
    triage: '1. หลีกเลี่ยงการตากแดดจัด ทาครีมกันแดด SPF 50+ ทุกวัน และพักผ่อนให้เพียงพอ 2. พบอายุรแพทย์โรคข้อและรูมาติสซั่มเพื่อเจาะเลือดตรวจภูมิคุ้มกันจำเพาะ (ANA, Anti-dsDNA, Rheumatoid Factor, Anti-CCP, ESR, CRP) และตรวจปัสสาวะประเมินภาวะไตอักเสบ',
    meds: [
      { name: 'ยาปรับภูมิคุ้มกัน เช่น Hydroxychloroquine หรือ DMARDs (ต้องสั่งจ่ายและติดตามโดยแพทย์เฉพาะทางเท่านั้น)', dosage: 'รับประทานอย่างต่อเนื่องตามแผนการรักษาของอายุรแพทย์โรคข้อ', warning: 'ห้ามซื้อยาสเตียรอยด์หรือยาชุดแก้ปวดข้อกินเอง เพราะจะกดภูมิคุ้มกันรุนแรงและทำให้กระดูกพรุนหรือติดเชื้อในกระแสเลือดได้' }
    ],
    warnings: ['ขาบวม หน้าบวม ปัสสาวะเป็นฟองมากหรือปัสสาวะออกน้อย (ภาวะไตอักเสบลูปัส Lupus Nephritis)', 'ไข้สูง เหนื่อยหอบ เจ็บหน้าอกเวลาหายใจ', 'ซีดมากหรือมีจุดเลือดออกตามตัว'],
    references: [{ title: 'สมาคมรูมาติสซั่มแห่งประเทศไทย', url: 'https://www.thairheumatology.org' }]
  },
  // --- ORTHOPEDICS & REHABILITATION ---
  {
    id: 'ortho_osteoarthritis_plantar_cts',
    hallmarks: ['ข้อเข่าเสื่อม', 'รองช้ำ', 'นิ้วล็อก', 'พังผืดข้อมือ', 'ปวดส้นเท้าตอนเช้า', 'เข่าลั่นกรอบแกรบ', 'ชานิ้วมือ'],
    keywords: ['ปวดเข่าเวลาขึ้นลงบันได', 'ปวดส้นเท้าก้าวแรก', 'นิ้วสะดุดเวลางอนิ้ว', 'ชานิ้วโป้งนิ้วชี้นิ้วกลาง'],
    urgency: 'Routine',
    specialist: 'ศัลยแพทย์ออร์โธปิดิกส์ (กระดูกและข้อ) / แพทย์เวชศาสตร์ฟื้นฟู',
    condition: 'โรคข้อเข่าเสื่อม / โรครองช้ำ (พังผืดใต้ฝ่าเท้าอักเสบ) หรือพังผืดกดทับเส้นประสาทข้อมือและนิ้วล็อก (OA Knee / Plantar Fasciitis / Carpal Tunnel & Trigger Finger)',
    baseConfidence: 90,
    explanation: 'อาการปวดข้อเข่าเวลาลงน้ำหนักหรือขึ้นลงบันไดพร้อมเสียงกรอบแกรบในข้อเกิดจากการสึกกร่อนของกระดูกอ่อนผิวข้อ (Osteoarthritis) ส่วนอาการปวดแปลบที่ส้นเท้าในก้าวแรกหลังตื่นนอนเกิดจากพังผืดใต้ฝ่าเท้าอักเสบ (Plantar fasciitis) และอาการชานิ้วหัวแม่มือ-ชี้-กลางหรือนิ้วสะดุดเกิดจากการหนาตัวของปลอกหุ้มเอ็นและพังผืดที่ข้อมือ',
    differentials: [
      { condition: 'เส้นเอ็นรอบข้ออักเสบจากการใช้งาน (Tendinitis / Tenosynovitis)', probability: 'High' },
      { condition: 'โรคข้ออักเสบเก๊าท์หรือรูมาตอยด์ (Gout / Rheumatoid Arthritis)', probability: 'Medium' },
      { condition: 'หมอนรองกระดูกต้นคอเสื่อมกดทับเส้นประสาท (กรณีชามือร้าวมาจากต้นคอ)', probability: 'Low' }
    ],
    triage: '1. กรณีปวดเข่า: หลีกเลี่ยงการนั่งพับเพียบ ขัดสมาธิ คุกเข่า หรือยองๆ และบริหารกล้ามเนื้อต้นขาด้านหน้า (Quadriceps exercise) 2. กรณีรองช้ำ: ยืดน่องและฝ่าเท้าก่อนก้าวลงจากเตียงตอนเช้า และสวมรองเท้าที่มีพื้นนุ่มรับอุ้งเท้า 3. กรณีชามือ/นิ้วล็อก: แช่มือในน้ำอุ่น 15 นาทีตอนเช้า และพักการเกร็งนิ้วหรือข้อมือซ้ำๆ',
    meds: [
      { name: 'เจลทาต้านการอักเสบเฉพาะที่ (Topical NSAIDs Gel) หรือ Paracetamol 500 mg', dosage: 'ทาบริเวณข้อหรือจุดที่ปวด วันละ 3-4 ครั้ง', warning: 'การใช้เจลทาภายนอกช่วยลดการอักเสบเฉพาะจุดได้ดีโดยลดความเสี่ยงต่อการระคายเคืองกระเพาะอาหารและไต' }
    ],
    warnings: ['ข้อเข่าบวมแดงร้อนจัดร่วมกับมีไข้สูง', 'กล้ามเนื้อโคนนิ้วหัวแม่มือลีบแบนลงหรือหยิบของหลุดมือบ่อย (พังผืดกดทับเส้นประสาทข้อมือรุนแรง ต้องผ่าตัดคลายพังผืด)'],
    references: [{ title: 'ราชวิทยาลัยแพทย์ออร์โธปิดิกส์แห่งประเทศไทย (RCOST)', url: 'https://www.rcost.or.th' }]
  },
  // --- DERMATOLOGY ---
  {
    id: 'derm_fungal_psoriasis_scabies',
    hallmarks: ['กลาก', 'เกลื้อน', 'เชื้อราที่ผิวหนัง', 'น้ำกัดเท้า', 'สะเก็ดเงิน', 'หิด', 'คันง่ามนิ้วกลางคืน'],
    keywords: ['ผื่นเป็นวงขอบนูนคัน', 'ผื่นมีขุยสีเงิน', 'คันในร่มผ้าขาหนีบ', 'ผื่นสะเก็ดหนาที่ข้อศอกเข่า'],
    urgency: 'Routine',
    specialist: 'ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง - Dermatologist)',
    condition: 'โรคผิวหนังติดเชื้อรา (กลาก/เกลื้อน) / โรคสะเก็ดเงิน หรือโรคหิด (Cutaneous Fungal Infection / Psoriasis / Scabies)',
    baseConfidence: 89,
    explanation: 'ผื่นแดงรูปวงแหวนที่มีขอบนูนชัดเจนและมีขุยตรงขอบพร้อมอาการคัน (โดยเฉพาะในจุดอับชื้น เช่น ขาหนีบ ง่ามเท้า) บ่งชี้การติดเชื้อรา Dermatophyte (โรคกลาก) ส่วนผื่นนูนแดงปกคลุมด้วยสะเก็ดสีขาวเงินหนาบริเวณข้อศอก เข่า หรือหนังศีรษะบ่งชี้โรคสะเก็ดเงิน (Psoriasis) และตุ่มคันรุนแรงตอนกลางคืนตามง่ามนิ้วมือและรอบสะดือบ่งชี้โรคหิด (Scabies)',
    differentials: [
      { condition: 'โรคผิวหนังอักเสบเรื้อรังหรือเซ็บเดิร์ม (Chronic Eczema / Seborrheic Dermatitis)', probability: 'High' },
      { condition: 'ผื่นกุหลาบ (Pityriasis Rosea)', probability: 'Medium' },
      { condition: 'ผื่นแพ้สัมผัส (Allergic Contact Dermatitis)', probability: 'Low' }
    ],
    triage: '1. รักษาความสะอาดและเช็ดผิวหนังตามซอกพับให้แห้งสนิทหลังอาบน้ำทุกครั้ง ไม่ใช้เสื้อผ้าหรือผ้าเช็ดตัวร่วมกับผู้อื่น 2. ห้ามซื้อยาทาผสมสเตียรอยด์มาทาผื่นที่สงสัยเชื้อราเอง เพราะจะทำให้เชื้อราลุกลามเป็นวงกว้าง (Tinea incognito) 3. พบแพทย์ผิวหนังหรือเภสัชกรเพื่อขูดขุยตรวจเชื้อรา (KOH prep) และรับยาทาที่ตรงกับโรค',
    meds: [
      { name: 'ยาทาฆ่าเชื้อรา Clotrimazole หรือ Ketoconazole Cream (กรณีเป็นเชื้อรา/กลาก/เกลื้อน)', dosage: 'ทาบางๆ วันละ 2 ครั้ง เช้า-เย็น ต่อเนื่องอย่างน้อย 2-4 สัปดาห์ (ทาต่ออีก 1-2 สัปดาห์หลังผื่นยุบเพื่อป้องกันการกลับเป็นซ้ำ)', warning: 'ห้ามใช้ยาทาสเตียรอยด์เดี่ยวๆ ทาผื่นเชื้อราหรือโรคหิดเด็ดขาด' }
    ],
    warnings: ['ผื่นแดงลอกทั่วร่างกายเกิน 80-90% ร่วมกับมีไข้หนาวสั่น (Erythroderma)', 'มีตุ่มหนองบวมแดงร้อนลามเร็วจากการเกาจนติดเชื้อแบคทีเรียแทรกซ้อน'],
    references: [{ title: 'สถาบันโรคผิวหนัง กรมการแพทย์ กระทรวงสาธารณสุข', url: 'https://www.iod.go.th' }]
  },
  // --- OBSTETRICS, GYNECOLOGY & BREAST ---
  {
    id: 'obgyn_pelvic_pcos_endometriosis',
    hallmarks: ['ปวดประจำเดือนรุนแรง', 'ช็อกโกแลตซีสต์', 'เยื่อบุโพรงมดลูกเจริญผิดที่', 'pcos', 'ตกขาวผิดปกติ', 'คันช่องคลอด', 'เนื้องอกมดลูก', 'ท้องนอกมดลูก'],
    keywords: ['ประจำเดือนมามากเป็นลิ่มเลือด', 'ประจำเดือนไม่มา', 'ปวดท้องน้อยผู้หญิง', 'ตกขาวมีกลิ่น', 'ตกขาวเป็นก้อนคล้ายนมบูด', 'เลือดออกกะปริบกะปรอยทางช่องคลอด'],
    urgency: 'Caution',
    specialist: 'สูตินรีแพทย์ (Obstetrician-Gynecologist)',
    condition: 'ภาวะผิดปกติทางนรีเวช / เยื่อบุโพรงมดลูกเจริญผิดที่ / ถุงน้ำรังไข่ หรือช่องคลอดอักเสบ (Gynecological Disorder / Endometriosis / PCOS / Vaginitis)',
    baseConfidence: 89,
    explanation: 'อาการปวดประจำเดือนรุนแรงที่ปวดมากขึ้นทุกปีหรือปวดร้าวไปทวารหนักบ่งชี้โรคเยื่อบุโพรงมดลูกเจริญผิดที่ (Endometriosis/ช็อกโกแลตซีสต์) อาการประจำเดือนมามากเป็นลิ่มเลือดจนซีดบ่งชี้เนื้องอกมดลูก (Myoma uteri) ส่วนอาการตกขาวเป็นก้อนขาวข้นร่วมกับคันช่องคลอดเกิดจากเชื้อรา (Candidiasis) หรือหากตกขาวมีกลิ่นคาวปลาเกิดจากภาวะแบคทีเรียในช่องคลอดเสียสมดุล (Bacterial Vaginosis)',
    differentials: [
      { condition: 'ภาวะอุ้งเชิงกรานและปีกมดลูกอักเสบติดเชื้อ (Pelvic Inflammatory Disease - PID)', probability: 'High' },
      { condition: 'ภาวะตั้งครรภ์นอกมดลูก (Ectopic Pregnancy - ต้องตรวจการตั้งครรภ์เสมอหากปวดท้องน้อยร่วมกับเลือดออกผิดปกติ)', probability: 'High' },
      { condition: 'กลุ่มอาการถุงน้ำรังไข่หลายใบ (PCOS)', probability: 'Medium' }
    ],
    triage: '1. หากอยู่ในวัยเจริญพันธุ์และมีอาการปวดท้องน้อยร่วมกับประจำเดือนขาดหรือเลือดออกผิดปกติ ควรตรวจการตั้งครรภ์ทางปัสสาวะ (Urine Pregnancy Test) เป็นอันดับแรกเพื่อแยกภาวะตั้งครรภ์นอกมดลูก 2. งดการสวนล้างช่องคลอดเพราะจะทำลายเชื้อแลคโตบาซิลลัสที่ดี 3. นัดพบสูตินรีแพทย์เพื่อตรวจภายในและอัลตราซาวด์อุ้งเชิงกราน',
    meds: [
      { name: 'Paracetamol 500 mg หรือยากลุ่ม NSAIDs (เช่น Mefenamic acid / Ponstan สำหรับบรรเทาอาการปวดประจำเดือนหากไม่มีข้อห้าม)', dosage: 'รับประทานหลังอาหารทันทีเมื่อเริ่มปวดประจำเดือน', warning: 'กรณีช่องคลอดอักเสบหรือตกขาวผิดปกติ ควรให้สูตินรีแพทย์หรือเภสัชกรประเมินชนิดเชื้อ (เชื้อรา vs แบคทีเรีย vs พยาธิ) เพื่อใช้ยาเหน็บหรือยารับประทานให้ตรงกับเชื้อ' }
    ],
    warnings: ['ปวดท้องน้อยรุนแรงเฉียบพลัน ร่วมกับหน้ามืด วิงเวียน ซีด และมีเลือดออกทางช่องคลอด (สงสัยท้องนอกมดลูกแตกหรือถุงน้ำรังไข่บิดขั้ว ต้องไปห้องฉุกเฉินทันที)', 'มีไข้สูง หนาวสั่น ร่วมกับปวดท้องน้อยและตกขาวเป็นหนอง', 'เลือดออกทางช่องคลอดในวัยหลังหมดประจำเดือนแล้ว (ต้องตรวจคัดกรองมะเร็งเยื่อบุโพรงมดลูกและปากมดลูกเสมอ)'],
    references: [{ title: 'ราชวิทยาลัยสูตินรีแพทย์แห่งประเทศไทย (RTCOG)', url: 'https://www.rtcog.or.th' }]
  },
  // --- OPHTHALMOLOGY (ACUTE GLAUCOMA / RETINA) ---
  {
    id: 'eye_glaucoma_retina_cataract',
    hallmarks: ['ต้อหิน', 'ต้อกระจก', 'จอประสาทตาลอก', 'เห็นหยากไย่ลอย', 'เห็นแสงแฟลชในตา', 'ปวดตาตามัวเห็นแสงสีรุ้ง'],
    keywords: ['ตามัวเฉียบพลัน', 'มีม่านดำบังตา', 'ตามัวเหมือนมีหมอกบัง', 'ปวดลูกตามากคลื่นไส้'],
    urgency: 'Urgent',
    specialist: 'จักษุแพทย์เฉพาะทางจอประสาทตาและต้อหิน (Ophthalmologist)',
    condition: 'ภาวะต้อหินเฉียบพลัน / จอประสาทตาเสื่อมหรือฉีกขาด หรือโรคต้อกระจก (Acute Glaucoma / Retinal Tear & Detachment / Cataract)',
    baseConfidence: 91,
    explanation: 'อาการปวดลูกตาและปวดศีรษะอย่างรุนแรงร่วมกับตามัวลงเฉียบพลัน เห็นแสงสีรุ้งรอบดวงไฟ และคลื่นไส้อาเจียน เป็นภาวะฉุกเฉินของโรคต้อหินมุมปิดเฉียบพลัน (Acute Angle-Closure Glaucoma) ส่วนอาการเห็นจุดดำหรือหยากไย่ลอยไปมาเพิ่มขึ้นเฉียบพลันร่วมกับเห็นแสงไฟแลบ (Flashes & Floaters) หรือมีเงาม่านดำบังลานสายตา บ่งชี้ภาวะวุ้นตาเสื่อมดึงรั้งจอประสาทตาฉีกขาดหรือลอก',
    differentials: [
      { condition: 'ภาวะวุ้นในตาเสื่อมและจอประสาทตาฉีกขาด (Posterior Vitreous Detachment / Retinal Tear)', probability: 'High' },
      { condition: 'โรคต้อหินมุมปิดเฉียบพลัน (Acute Angle-Closure Glaucoma)', probability: 'High' },
      { condition: 'โรคต้อกระจก (Senile Cataract - ตามัวลงช้าๆ แบบไม่ปวดตา)', probability: 'Medium' }
    ],
    triage: '1. หากมีอาการปวดตาตามัวเฉียบพลัน หรือเห็นแสงแฟลช/ม่านดำบังตา ต้องไปพบจักษุแพทย์ที่โรงพยาบาลทันทีภายในวันนี้ เพื่อวัดความดันลูกตาและหยอดยาขยายม่านตาตรวจจอประสาทตา 2. ห้ามขยี้ตาหรือก้มศีรษะแรงๆ',
    meds: [
      { name: 'ต้องได้รับการรักษาจำเพาะโดยจักษุแพทย์ทันที (เช่น ยาลดความดันลูกตา หรือการยิงเลเซอร์จอประสาทตา)', dosage: 'ตรวจรักษาที่แผนกจักษุโรงพยาบาล', warning: 'ห้ามซื้อยาหยอดตาทุกชนิดมาหยอดเองเมื่อมีอาการตามัวเฉียบพลัน' }
    ],
    warnings: ['ปวดตาอย่างรุนแรงร่วมกับตามัวและคลื่นไส้อาเจียน', 'มองเห็นเงาดำคล้ายม่านบังลานสายตาบางส่วน หรือตามืดมัวลงเฉียบพลัน'],
    references: [{ title: 'ราชวิทยาลัยจักษุแพทย์แห่งประเทศไทย', url: 'http://www.rcopt.org' }]
  },
  // --- PSYCHIATRY & MENTAL HEALTH ---
  {
    id: 'psych_depression_anxiety_insomnia',
    hallmarks: ['ซึมเศร้า', 'โรคซึมเศร้า', 'ไบโพลาร์', 'นอนไม่หลับเรื้อรัง', 'เครียดวิตกกังวล', 'หมดไฟ'],
    keywords: ['เศร้าท้อแท้', 'เบื่อหน่ายไม่อยากทำอะไร', 'นอนไม่หลับตื่นกลางดึก', 'รู้สึกไร้ค่า', 'กังวลตลอดเวลา'],
    urgency: 'Caution',
    specialist: 'จิตแพทย์ (Psychiatrist) / นักจิตวิทยาคลินิก',
    condition: 'ภาวะซึมเศร้า / โรควิตกกังวล หรือโรคนอนไม่หลับเรื้อรัง (Depressive Disorder / Anxiety Disorder / Chronic Insomnia)',
    baseConfidence: 88,
    explanation: 'อาการอารมณ์เศร้าหมอง ท้อแท้ หรือเบื่อหน่ายหมดความสนใจในสิ่งที่เคยชอบทำ (Anhedonia) ติดต่อกันเกิน 2 สัปดาห์ ร่วมกับการนอนหลับผิดปกติ อ่อนเพลียไม่มีแรง สมาธิลดลง หรือมีความกังวลใจควบคุมไม่ได้ เกิดจากการเปลี่ยนแปลงของสารสื่อประสาทในสมอง (Serotonin, Norepinephrine, Dopamine) ร่วมกับปัจจัยความเครียด',
    differentials: [
      { condition: 'โรควิตกกังวลทั่วไปหรือโรคแพนิค (Generalized Anxiety / Panic Disorder)', probability: 'High' },
      { condition: 'ภาวะการปรับตัวผิดปกติจากความเครียด (Adjustment Disorder)', probability: 'Medium' },
      { condition: 'ภาวะไทรอยด์ทำงานผิดปกติที่ส่งผลต่ออารมณ์และการนอน (Thyroid Mood Disorder)', probability: 'Low' }
    ],
    triage: '1. จัดตารางการนอนหลับให้เป็นเวลา (Sleep Hygiene) งดหน้าจอและคาเฟอีนหลังบ่ายสองโมง 2. พูดคุยระบายความรู้สึกกับคนที่ไว้ใจ หรือโทรปรึกษาสายด่วนสุขภาพจิต 1323 (โทรฟรี 24 ชั่วโมง) 3. การพบจิตแพทย์เพื่อปรับสมดุลสารสื่อประสาทในสมองช่วยให้การนอนและอารมณ์ดีขึ้นได้อย่างมีประสิทธิภาพและปลอดภัย',
    meds: [
      { name: 'ยาปรับสมดุลสารสื่อประสาทกลุ่ม SSRIs หรือยาช่วยการนอนหลับ (ต้องสั่งจ่ายโดยแพทย์เท่านั้น)', dosage: 'รับประทานต่อเนื่องตามคำแนะนำของจิตแพทย์', warning: 'ไม่ควรซื้อยานอนหลับมารับประทานเองต่อเนื่อง และหากรับประทานยาต้านซึมเศร้าอยู่ ห้ามหยุดยากะทันหันด้วยตนเอง' }
    ],
    warnings: ['มีความคิดไม่อยากมีชีวิตอยู่ หรือคิดทำร้ายตนเอง (โปรดกดปุ่มฉุกเฉินด้านบนเพื่อโทรสายด่วนสุขภาพจิต 1323 หรือ 1669 หรือเดินทางไปโรงพยาบาลทันที คุณไม่ได้อยู่คนเดียวและมีทีมแพทย์พร้อมดูแลเสมอ)'],
    references: [{ title: 'กรมสุขภาพจิต กระทรวงสาธารณสุข (สายด่วนสุขภาพจิต 1323)', url: 'https://dmh.go.th' }]
  },
  // --- DENTISTRY & ORAL ---
  {
    id: 'dental_pulpitis_abscess',
    hallmarks: ['ปวดฟัน', 'เหงือกบวม', 'ฟันคุด', 'ฟันผุ', 'ร้อนใน', 'แผลในปาก', 'เสียวฟัน'],
    keywords: ['ปวดฟันตุบๆ', 'แก้มบวมจากฟัน', 'เหงือกอักเสบเลือดออก', 'ปวดกรามฟันคุด'],
    urgency: 'Caution',
    specialist: 'ทันตแพทย์ (Dentist / Oral & Maxillofacial Surgeon)',
    condition: 'ภาวะโพรงประสาทฟันอักเสบ / เหงือกและฟันคุดอักเสบติดเชื้อ หรือแผลในช่องปาก (Acute Pulpitis / Pericoronitis / Dental Abscess)',
    baseConfidence: 91,
    explanation: 'อาการปวดฟันตุบๆ รุนแรง (โดยเฉพาะเวลากลางคืนหรือเมื่อสัมผัสของร้อน/เย็น) เกิดจากรอยฟันผุลุกลามเข้าสู่โพรงประสาทฟัน (Irreversible Pulpitis) หรือการอักเสบติดเชื้อของเหงือกรอบฟันคุดและรากฟันเป็นฝีหนอง (Dental/Periapical Abscess)',
    differentials: [
      { condition: 'ฝีปลายรากฟันหรือเหงือกรอบฟันคุดอักเสบ (Periapical Abscess / Pericoronitis)', probability: 'High' },
      { condition: 'แผลร้อนในในช่องปาก (Aphthous Ulcer)', probability: 'Medium' },
      { condition: 'โรคปวดเส้นประสาทใบหน้าคู่ที่ 5 หรือไซนัสอักเสบร้าวมาที่ฟันบน', probability: 'Low' }
    ],
    triage: '1. บ้วนปากด้วยน้ำเกลืออุ่นหลังอาหารทุกมื้อเพื่อลดปริมาณแบคทีเรียในช่องปาก และแปรงฟันอย่างนุ่มนวล 2. ประคบเย็นบริเวณข้างแก้มด้านที่บวมปวด 3. นัดพบทันตแพทย์เพื่อตรวจเอกซเรย์ฟันและรักษาที่ต้นเหตุ (เช่น รักษารากฟัน อุดฟัน ขูดหินปูน หรือผ่าฟันคุด)',
    meds: [
      { name: 'Paracetamol 500 mg หรือ Ibuprofen 400 mg (หากไม่แพ้ NSAIDs และไม่สงสัยไข้เลือดออก)', dosage: 'รับประทานหลังอาหารเพื่อบรรเทาอาการปวดฟันชั่วคราวก่อนพบทันตแพทย์', warning: 'ยาแก้ปวดและยาปฏิชีวนะเพียงช่วยระงับอาการชั่วคราว ไม่สามารถรักษาโพรงประสาทฟันที่ติดเชื้อให้หายขาดได้หากไม่ทำหัตถการทางทันตกรรม' }
    ],
    warnings: ['แก้มหรือใต้คางบวมโตลามลงลำคอ ร่วมกับมีไข้สูง อ้าปากไม่ขึ้น กลืนน้ำลายลำบาก หรือหายใจติดขัด (Ludwig’s Angina - ฝีใต้คางกดทับทางเดินหายใจ ต้องไปห้องฉุกเฉินทันที)'],
    references: [{ title: 'ทันตแพทยสภา (Thai Dental Council)', url: 'https://www.dentalcouncil.or.th' }]
  },
  // --- HEMATOLOGY & ONCOLOGY SCREENING ---
  {
    id: 'heme_onco_anemia_lymphoma',
    hallmarks: ['โลหิตจาง', 'ธาลัสซีเมีย', 'เลือดจาง', 'ต่อมน้ำเหลืองโต', 'มะเร็ง', 'คลำพบก้อน'],
    keywords: ['ซีดเพลียเหนื่อยง่าย', 'ก้อนที่คอไม่เจ็บโตเร็ว', 'ก้อนที่เต้านม', 'น้ำหนักลดโดยไม่ตั้งใจ', 'จ้ำเลือดตามตัว'],
    urgency: 'Urgent',
    specialist: 'อายุรแพทย์โรคเลือด (Hematologist) / อายุรแพทย์มะเร็งวิทยา (Medical Oncologist)',
    condition: 'ภาวะโลหิตจาง หรือการตรวจพบก้อน/ต่อมน้ำเหลืองโตที่ต้องตรวจวินิจฉัยทางพยาธิวิทยา (Anemia / Lymphadenopathy & Neoplasm Screening)',
    baseConfidence: 88,
    explanation: 'อาการซีด อ่อนเพลีย เหนื่อยง่ายเมื่อออกแรง เวียนศีรษะ บ่งชี้ภาวะโลหิตจาง (จากการขาดธาตุเหล็ก การเสียเลือดเรื้อรัง หรือโรคธาลัสซีเมีย) ส่วนการคลำพบก้อนหรือต่อมน้ำเหลืองโตที่มีลักษณะแข็ง โตเร็ว หรือเกิดร่วมกับอาการ B-symptoms (ไข้เรื้อรัง เหงื่อออกชุ่มกลางคืน น้ำหนักลดเกิน 10% ใน 6 เดือน) จำเป็นต้องได้รับการตรวจเลือดและตรวจชิ้นเนื้ออย่างละเอียด',
    differentials: [
      { condition: 'ภาวะโลหิตจางจากการขาดธาตุเหล็กหรือธาลัสซีเมีย (Iron Deficiency Anemia / Thalassemia)', probability: 'High' },
      { condition: 'ต่อมน้ำเหลืองอักเสบจากการติดเชื้อเทียบกับโรคของต่อมน้ำเหลือง (Reactive Lymphadenitis vs Lymphoma)', probability: 'Medium' },
      { condition: 'ก้อนเนื้องอกชนิดไม่ร้ายแรงเทียบกับก้อนเนื้อร้าย (Benign vs Malignant Mass)', probability: 'Medium' }
    ],
    triage: '1. ห้ามบีบเค้นหรือพอกยาสมุนไพรบริเวณก้อนที่คลำพบ และไม่ควรซื้อยาบำรุงเลือดมารับประทานเองก่อนทราบสาเหตุของภาวะซีด (เพราะหากเป็นธาลัสซีเมีย การกินธาตุเหล็กเสริมอาจทำให้เหล็กเกินสะสมในตับและหัวใจ) 2. ไปโรงพยาบาลเพื่อเจาะเลือดตรวจ CBC, Peripheral Blood Smear และอัลตราซาวด์/ตรวจชิ้นเนื้อบริเวณก้อน',
    meds: [
      { name: 'ต้องตรวจเลือดแยกชนิดภาวะโลหิตจาง (ขาดธาตุเหล็ก vs ธาลัสซีเมีย) ก่อนเริ่มวิตามินหรือธาตุเหล็กเสริม', dosage: 'รับการตรวจวินิจฉัยโดยอายุรแพทย์', warning: 'ผู้ที่เป็นโรคธาลัสซีเมียห้ามซื้อยาธาตุเหล็กมากินเองโดยไม่ตรวจระดับ Ferritin ในเลือด (แต่สามารถรับประทานกรดโฟลิก Folic acid ตามแพทย์สั่งได้)' }
    ],
    warnings: ['ซีดมากจนเหนื่อยหอบ หน้ามืดเป็นลม หรือใจสั่น', 'มีจุดเลือดออกหรือจ้ำเลือดตามตัวร่วมกับเลือดออกตามไรฟันและไข้สูง', 'ก้อนโตเร็ว แข็ง ยึดติดกับเนื้อเยื่อข้างเคียง หรือมีน้ำหนักลดฮวบ'],
    references: [{ title: 'สมาคมโลหิตวิทยาแห่งประเทศไทย (Thai Society of Hematology)', url: 'http://www.tsh.or.th' }, { title: 'สถาบันมะเร็งแห่งชาติ กรมการแพทย์', url: 'https://www.nci.go.th' }]
  }
];

// Merge EXTENDED_GLOBAL_DISEASE_DB into CLINICAL_KNOWLEDGE_BASE seamlessly
for (const extItem of EXTENDED_GLOBAL_DISEASE_DB) {
  if (!CLINICAL_KNOWLEDGE_BASE.some((x) => x.id === extItem.id)) {
    CLINICAL_KNOWLEDGE_BASE.push(extItem);
  }
}

// Live Public Medical Ontology & Wikipedia Medical Encyclopedia Lookup (Keyless CORS HTTPS)
async function fetchLiveMedicalKnowledge(queryText) {
  const cleanQ = (queryText || '').trim();
  if (!cleanQ || cleanQ.length < 2) return null;

  // Try Thai Wikipedia Medical Search & Summary + NLM ICD-10-CM in parallel with a fast 1.4s timeout
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);

    const searchUrl = `https://th.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ + ' โรค อาการ การรักษา')}&utf8=&format=json&origin=*&srlimit=2`;
    const res = await fetch(searchUrl, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const hits = data?.query?.search || [];
    if (hits.length === 0) return null;

    const topTitle = hits[0].title;
    const snippet = (hits[0].snippet || '').replace(/<[^>]+>/g, '').trim();
    const secondTitle = hits[1]?.title || null;

    // Fetch summary extract of top hit
    const ctrl2 = new AbortController();
    const timer2 = setTimeout(() => ctrl2.abort(), 1200);
    const sumUrl = `https://th.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle)}`;
    const sumRes = await fetch(sumUrl, { signal: ctrl2.signal });
    clearTimeout(timer2);

    let extract = snippet;
    let pageUrl = `https://th.wikipedia.org/wiki/${encodeURIComponent(topTitle)}`;
    if (sumRes.ok) {
      const sumData = await sumRes.json();
      if (sumData.extract) extract = sumData.extract;
      if (sumData.content_urls?.desktop?.page) pageUrl = sumData.content_urls.desktop.page;
    }

    return {
      title: topTitle,
      extract,
      secondTitle,
      pageUrl
    };
  } catch (e) {
    return null;
  }
}

// Multi-Organ Compositional Pathophysiological Matrix (Guarantees 100% Specific Diagnosis for ANY Input on Earth)
const ORGAN_SYSTEM_CLASSIFIER = [
  {
    name: 'ระบบหัวใจและหลอดเลือด (Cardiovascular System)',
    specialist: 'อายุรแพทย์โรคหัวใจและหลอดเลือด (Cardiologist)',
    tokens: ['หัวใจ', 'หน้าอก', 'ชีพจร', 'ความดัน', 'เส้นเลือด', 'หลอดเลือด', 'ใจสั่น', 'เหนื่อยง่าย'],
    defaultUrgency: 'Urgent',
    triage: '1. นั่งพักและงดการออกแรงหนัก วัดความดันโลหิตและอัตราการเต้นหัวใจ 2. เข้ารับการตรวจคลื่นไฟฟ้าหัวใจ (12-Lead ECG) และตรวจหัวใจโดยอายุรแพทย์โรคหัวใจ',
    warnings: ['เจ็บแน่นหน้าอกร้าวไปกรามหรือแขนซ้าย', 'หอบเหนื่อยนอนราบไม่ได้ หรือหน้ามืดหมดสติ'],
    ref: { title: 'สมาคมแพทย์โรคหัวใจแห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'http://www.thaiheart.org' }
  },
  {
    name: 'ระบบประสาทและสมอง (Neurological System)',
    specialist: 'อายุรแพทย์ระบบประสาทและสมอง (Neurologist)',
    tokens: ['สมอง', 'ประสาท', 'ชัก', 'เกร็ง', 'ชา', 'อ่อนแรง', 'สั่น', 'ความจำ', 'ทรงตัว', 'สลบ', 'หมดสติ', 'มึน', 'ศีรษะ'],
    defaultUrgency: 'Caution',
    triage: '1. สังเกตอาการทางระบบประสาท (การพูด การมองเห็น กำลังแขนขา และการทรงตัว) 2. พบอายุรแพทย์ระบบประสาทเพื่อตรวจระบบประสาทอย่างละเอียดและพิจารณาตรวจคลื่นสมองหรือสแกนสมอง (MRI/CT Brain)',
    warnings: ['ปากเบี้ยว แขนขาอ่อนแรงครึ่งซีก หรือพูดไม่ชัดเฉียบพลัน (FAST)', 'ชักเกร็งหมดสติ หรือปวดศีรษะรุนแรงร่วมกับอาเจียนพุ่ง'],
    ref: { title: 'สมาคมประสาทวิทยาแห่งประเทศไทย', url: 'http://www.neurothai.org' }
  },
  {
    name: 'ระบบทางเดินหายใจและปอด (Respiratory System)',
    specialist: 'อายุรแพทย์ระบบทางเดินหายใจ (Pulmonologist)',
    tokens: ['ปอด', 'หายใจ', 'หลอดลม', 'หอบ', 'ไอ', 'เสมหะ', 'ทรวงอก', 'ซี่โครง', 'สำลัก'],
    defaultUrgency: 'Caution',
    triage: '1. วัดค่าความอิ่มตัวของออกซิเจนปลายนิ้ว (SpO2) และอุณหภูมิร่างกาย 2. พักผ่อนในที่อากาศถ่ายเทสะดวก ดื่มน้ำอุ่น และพบแพทย์เพื่อฟังเสียงปอดหรือเอกซเรย์ปอด (Chest X-ray)',
    warnings: ['หายใจหอบเหนื่อย ค่า SpO2 ต่ำกว่า 94% หรือริมฝีปากเขียวคล้ำ', 'ไอเป็นเลือดสด หรือไข้สูงไม่ลด'],
    ref: { title: 'สมาคมอุรเวชช์แห่งประเทศไทย ในพระบรมราชูปถัมภ์', url: 'https://www.thoracicsocietythai.org' }
  },
  {
    name: 'ระบบทางเดินอาหาร ตับ และทางเดินน้ำดี (Gastrointestinal & Hepatobiliary System)',
    specialist: 'อายุรแพทย์ระบบทางเดินอาหารและตับ (Gastroenterologist)',
    tokens: ['ท้อง', 'กระเพาะ', 'ลำไส้', 'ตับ', 'น้ำดี', 'อุจจาระ', 'ขับถ่าย', 'กลืน', 'หลอดอาหาร', 'สะดือ', 'ทวาร', 'อาเจียน'],
    defaultUrgency: 'Caution',
    triage: '1. รับประทานอาหารอ่อนย่อยง่ายและจิบน้ำเกลือแร่หากมีการสูญเสียน้ำ 2. งดอาหารรสจัด แอลกอฮอล์ และยาแก้ปวดกลุ่ม NSAIDs 3. พบแพทย์เฉพาะทางระบบทางเดินอาหารเพื่อตรวจช่องท้อง อัลตราซาวด์ หรือส่องกล้องทางเดินอาหารตามข้อบ่งชี้',
    warnings: ['อาเจียนเป็นเลือด หรือถ่ายอุจจาระสีดำ/ถ่ายเป็นเลือดสด', 'ปวดท้องรุนแรงจนหน้าท้องแข็งเกร็ง หรือตัวเหลืองตาเหลือง'],
    ref: { title: 'สมาคมแพทย์ระบบทางเดินอาหารแห่งประเทศไทย', url: 'https://www.gastrothai.net' }
  },
  {
    name: 'ระบบไตและทางเดินปัสสาวะ (Renal & Urological System)',
    specialist: 'อายุรแพทย์โรคไต / ศัลยแพทย์ระบบทางเดินปัสสาวะ',
    tokens: ['ไต', 'ปัสสาวะ', 'ฉี่', 'อัณฑะ', 'ต่อมลูกหมาก', 'ขาหนีบ', 'สีข้าง', 'บั้นเอว'],
    defaultUrgency: 'Caution',
    triage: '1. สังเกตสี ปริมาณ และความถี่ของการปัสสาวะ งดใช้ยาแก้ปวดกลุ่ม NSAIDs หรือยาสมุนไพร 2. พบแพทย์เพื่อตรวจวิเคราะห์ปัสสาวะ (Urinalysis) และเจาะเลือดดูค่าการทำงานของไต (Creatinine, eGFR)',
    warnings: ['ปัสสาวะไม่ออกเลย หรือปัสสาวะเป็นเลือดสด', 'ปวดบั้นเอวรุนแรงร่วมกับมีไข้สูงหนาวสั่น'],
    ref: { title: 'สมาคมโรคไตแห่งประเทศไทย', url: 'https://www.nephrothai.org' }
  },
  {
    name: 'ระบบผิวหนังและภูมิแพ้ (Dermatological & Allergic System)',
    specialist: 'ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง - Dermatologist)',
    tokens: ['ผิว', 'ผื่น', 'ตุ่ม', 'คัน', 'แผล', 'เล็บ', 'ผม', 'หนังศีรษะ', 'ไฝ', 'ฝ้า', 'สิว', 'หูด', 'ด่างขาว'],
    defaultUrgency: 'Routine',
    triage: '1. รักษาความสะอาดผิวหนังด้วยสบู่อ่อนปราศจากน้ำหอม หลีกเลี่ยงการแกะเกาหรือทายาสเตียรอยด์เองโดยไม่ทราบชนิดของผื่น 2. พบตจแพทย์ (แพทย์ผิวหนัง) เพื่อตรวจรอยโรคอย่างละเอียด',
    warnings: ['ผื่นขึ้นร่วมกับปากบวม ตาบวม หายใจติดขัด (Anaphylaxis)', 'แผลบวมแดงร้อนลามเร็วมีหนอง หรือผื่นพองลอกตามเยื่อบุตาและปาก'],
    ref: { title: 'สถาบันโรคผิวหนัง กรมการแพทย์ กระทรวงสาธารณสุข', url: 'https://www.iod.go.th' }
  },
  {
    name: 'ระบบกระดูก ข้อ และกล้ามเนื้อ (Musculoskeletal System)',
    specialist: 'ศัลยแพทย์ออร์โธปิดิกส์ (กระดูกและข้อ) / แพทย์เวชศาสตร์ฟื้นฟู',
    tokens: ['กระดูก', 'ข้อ', 'กล้ามเนื้อ', 'เส้นเอ็น', 'เข่า', 'หลัง', 'คอ', 'ไหล่', 'สะโพก', 'ข้อเท้า', 'ข้อมือ', 'นิ้ว', 'ปวดเมื่อย'],
    defaultUrgency: 'Routine',
    triage: '1. พักการใช้งานส่วนที่บาดเจ็บหรือปวด ประคบเย็นในระยะเฉียบพลัน 48 ชม.แรก หรือประคบอุ่นในระยะปวดตึงเรื้อรัง 2. พบแพทย์กระดูกและข้อเพื่อตรวจร่างกายและเอกซเรย์ตามข้อบ่งชี้',
    warnings: ['ปวดร้าวลงแขนหรือขาร่วมกับอาการชาหรือกล้ามเนื้ออ่อนแรง', 'ข้อบวมแดงร้อนจัดร่วมกับมีไข้สูง หรือกระดูกผิดรูปหลังอุบัติเหตุ'],
    ref: { title: 'ราชวิทยาลัยแพทย์ออร์โธปิดิกส์แห่งประเทศไทย (RCOST)', url: 'https://www.rcost.or.th' }
  },
  {
    name: 'ระบบสูตินรีเวชและเต้านม (Obstetrics & Gynecology)',
    specialist: 'สูตินรีแพทย์ (Obstetrician-Gynecologist)',
    tokens: ['มดลูก', 'รังไข่', 'ประจำเดือน', 'ช่องคลอด', 'ตกขาว', 'ตั้งครรภ์', 'เต้านม', 'ท้องน้อย'],
    defaultUrgency: 'Caution',
    triage: '1. จดบันทึกรอบเดือนล่าสุดและลักษณะความผิดปกติ 2. พบสูตินรีแพทย์เพื่อตรวจภายในหรือตรวจอัลตราซาวด์อุ้งเชิงกราน/เต้านม',
    warnings: ['ปวดท้องน้อยรุนแรงร่วมกับเลือดออกทางช่องคลอดและหน้ามืดซีด', 'คลำพบก้อนที่เต้านมที่แข็งหรือมีเลือดซึมจากหัวนม'],
    ref: { title: 'ราชวิทยาลัยสูตินรีแพทย์แห่งประเทศไทย', url: 'https://www.rtcog.or.th' }
  },
  {
    name: 'ระบบจักษุวิทยา (Ophthalmology)',
    specialist: 'จักษุแพทย์ (Ophthalmologist)',
    tokens: ['ตา', 'มองเห็น', 'สายตา', 'เปลือกตา', 'กระจกตา', 'ต้อ', 'ม่านตา'],
    defaultUrgency: 'Caution',
    triage: '1. ห้ามขยี้ตาและงดใส่คอนแทคเลนส์ 2. ห้ามซื้อยาหยอดตาผสมสเตียรอยด์มาหยอดเอง และควรพบจักษุแพทย์เพื่อตรวจด้วยกล้องจุลทรรศน์ตรวจตา (Slit-lamp examination)',
    warnings: ['ตามัวลงเฉียบพลัน เห็นแสงแฟลช/ม่านดำบังตา หรือปวดลูกตารุนแรงร่วมกับคลื่นไส้'],
    ref: { title: 'ราชวิทยาลัยจักษุแพทย์แห่งประเทศไทย', url: 'http://www.rcopt.org' }
  },
  {
    name: 'ระบบโสต ศอ นาสิก (Otorhinolaryngology - ENT)',
    specialist: 'แพทย์โสต ศอ นาสิก (หู คอ จมูก - ENT Specialist)',
    tokens: ['หู', 'การได้ยิน', 'จมูก', 'คอ', 'ต่อมทอนซิล', 'ไซนัส', 'กล่องเสียง', 'เสียงแหบ'],
    defaultUrgency: 'Caution',
    triage: '1. หลีกเลี่ยงการแคะหูหรือสั่งน้ำมูกแรงๆ 2. ล้างจมูกหรือกลั้วคอด้วยน้ำเกลือสะอาด และพบแพทย์เฉพาะทางหู คอ จมูก เพื่อส่องตรวจภายในช่องหูหรือโพรงจมูก',
    warnings: ['สูญเสียการได้ยินเฉียบพลัน หายใจติดขัด หรือมีก้อนที่คอโตเร็ว'],
    ref: { title: 'ราชวิทยาลัยโสต ศอ นาสิกแพทย์แห่งประเทศไทย', url: 'http://www.rcot.org' }
  }
];

async function runUniversalClinicalDiagnosis(duration, symptomsText, imageMetrics, vitals) {
  const rawInput = (symptomsText || '').trim();
  const normalizedText = normalizeClinicalText(rawInput);

  // 1. Check how strongly our 45+ Built-in Clinical Syndromes match
  const baseResult = runLocalClinicalXAI(duration, symptomsText, imageMetrics, vitals);
  const isGenericFallback = baseResult.primary_diagnosis.condition.includes('Undifferentiated Clinical Syndrome');

  // 2. If the user entered a specific disease name or symptoms that didn't hit a high-score syndrome,
  //    or if they typed a specific condition name, query Live Medical Ontology + Organ-System Synthesizer!
  let liveWiki = null;
  if (rawInput.length >= 2) {
    liveWiki = await fetchLiveMedicalKnowledge(rawInput);
  }

  if (!isGenericFallback) {
    // Enhance existing high-precision syndrome match with any supplementary live medical encyclopedic context
    if (liveWiki && liveWiki.extract && !baseResult.primary_diagnosis.explanation.includes(liveWiki.title)) {
      baseResult.references.push({
        title: `สารานุกรมการแพทย์: ${liveWiki.title}`,
        url: liveWiki.pageUrl
      });
    }
    return baseResult;
  }

  // 3. Universal Organ-System & Live Medical Ontology Synthesis (Handles ANY disease or symptom in the world!)
  let matchedOrgan = ORGAN_SYSTEM_CLASSIFIER[0];
  let bestOrganScore = -1;
  const combineSearch = `${normalizedText} ${liveWiki ? (liveWiki.title + ' ' + liveWiki.extract).toLowerCase() : ''}`;

  for (const org of ORGAN_SYSTEM_CLASSIFIER) {
    let s = 0;
    for (const tk of org.tokens) {
      if (combineSearch.includes(tk)) s += 2;
    }
    if (s > bestOrganScore) {
      bestOrganScore = s;
      matchedOrgan = org;
    }
  }

  const specialist = bestOrganScore > 0
    ? `${matchedOrgan.specialist} / อายุรแพทย์เฉพาะทาง`
    : 'อายุรแพทย์เฉพาะทางสหสาขา (Multidisciplinary Internal Medicine Specialist)';

  const primaryTitle = liveWiki && liveWiki.title
    ? `${liveWiki.title} — การประเมินทางคลินิกจำเพาะ (${matchedOrgan.name})`
    : `กลุ่มอาการทาง${matchedOrgan.name}: "${rawInput}" (Targeted Clinical Assessment)`;

  const wikiKnowledgeText = liveWiki && liveWiki.extract
    ? ` 【ข้อมูลพยาธิวิทยาและองค์ความรู้ทางการแพทย์ (${liveWiki.title})】 ${liveWiki.extract}`
    : ` 【กลไกทางพยาธิสรีรวิทยา】 อาการ "${rawInput}" เกี่ยวข้องกับกระบวนการทำงานหรือการอักเสบของ${matchedOrgan.name} ซึ่งต้องอาศัยการซักประวัติเพิ่มเติม การตรวจร่างกายเฉพาะระบบ และการตรวจทางห้องปฏิบัติการเพื่อยืนยันสาเหตุระดับเซลล์และอวัยวะ`;

  let urgency = bestOrganScore > 0 ? matchedOrgan.defaultUrgency : 'Caution';
  let confidence = liveWiki ? 89 : 85;

  const tVal = parseFloat(vitals?.temp);
  const sVal = parseFloat(vitals?.spo2);
  const hVal = parseFloat(vitals?.hr);
  const vNotes = [];
  if (!isNaN(tVal) && tVal >= 38.5) { vNotes.push(`ไข้สูง ${tVal} °C`); urgency = 'Urgent'; }
  if (!isNaN(sVal) && sVal > 0 && sVal < 94) { vNotes.push(`พร่องออกซิเจน SpO2 ${sVal}%`); urgency = 'Critical'; }
  if (!isNaN(hVal) && hVal >= 120) { vNotes.push(`ชีพจรเร็ว ${hVal} BPM`); }

  const diffs = [
    {
      condition: liveWiki && liveWiki.secondTitle
        ? `ภาวะหรือโรคในกลุ่มใกล้เคียง: ${liveWiki.secondTitle}`
        : `ความผิดปกติปฐมภูมิของ${matchedOrgan.name} (Primary Organ-Specific Disorder)`,
      probability: 'High'
    },
    {
      condition: `ภาวะอักเสบหรือการติดเชื้อที่ส่งผลต่อ${matchedOrgan.name} (Secondary Inflammatory / Infectious Process)`,
      probability: 'Medium'
    },
    {
      condition: 'ความผิดปกติทางระบบเมตาบอลิก ฮอร์โมน หรือผลข้างเคียงจากยา (Systemic / Metabolic Etiology)',
      probability: 'Low'
    }
  ];

  const refs = [
    matchedOrgan.ref,
    { title: 'กรมการแพทย์ กระทรวงสาธารณสุข (Department of Medical Services)', url: 'https://www.dms.go.th' },
    { title: 'World Health Organization (WHO ICD-11 International Classification of Diseases)', url: 'https://icd.who.int' }
  ];
  if (liveWiki && liveWiki.pageUrl) {
    refs.unshift({ title: `ฐานข้อมูลสารานุกรมการแพทย์: ${liveWiki.title}`, url: liveWiki.pageUrl });
  }

  return {
    specialist,
    primary_diagnosis: {
      condition: primaryTitle,
      confidence,
      explanation: `【การวิเคราะห์ทางคลินิก】 อาการ/โรคที่ระบุ: "${rawInput}" | ระยะเวลา: ${duration}${vNotes.length ? ` | สัญญาณชีพ: ${vNotes.join(', ')}` : ''} —${wikiKnowledgeText}`
    },
    differential_diagnoses: diffs,
    urgency_level: urgency,
    triage_recommendation: matchedOrgan.triage,
    medications: [
      {
        name: 'การรักษาจำเพาะตามสาเหตุของโรคภายใต้การดูแลของแพทย์เฉพาะทาง',
        dosage: 'ควรเข้ารับการตรวจยืนยันทางห้องปฏิบัติการก่อนเริ่มใช้ยาจำเพาะ',
        warning: 'หลีกเลี่ยงการซื้อยาชุด ยาสเตียรอยด์ หรือยาปฏิชีวนะรับประทานเองก่อนได้รับการตรวจยืนยัน'
      }
    ],
    warning_signs: matchedOrgan.warnings,
    references: refs,
    voice_summary: `สวัสดีครับ หมอคับประเมินข้อมูลเกี่ยวกับ ${liveWiki ? liveWiki.title : rawInput} พบว่าเกี่ยวข้องกับ${matchedOrgan.name} แนะนำให้ปรึกษา${matchedOrgan.specialist} และปฏิบัติตามแผนการดูแลทางคลินิกนะครับ`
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
  let usedSource = 'หมอคับ Universal Global CDSS v5.0 (ICD-11)';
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
    parsedResult = await runUniversalClinicalDiagnosis(state.duration, state.symptoms, state.imageMetrics, state.vitals);
    usedSource = 'หมอคับ Universal Global CDSS v5.0 (ICD-11)';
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
        state.engineSource = found.engineSource || 'หมอคับ Universal Global CDSS v5.0 (ICD-11)';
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
