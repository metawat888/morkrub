/**
 * หมอคับ (MorKrub) - AI Doctor OS Next-Gen Triage System
 * Production Engine for GitHub Pages & Vercel
 * Supports:
 *  1) Direct Gemini API (gemini-2.5-flash + gemini-2.5-flash-preview-tts) via Settings Key
 *  2) Vercel Serverless Function (/api/triage with GEMINI_API_KEY env var)
 *  3) Built-in Clinical XAI Medical Triage Engine + Canvas Lesion Scanner + Thai Voice Briefing
 */

const SYSTEM_PROMPT = `You are "หมอคับ (AI Doctor OS)", an elite next-generation medical diagnostic system.
Analyze symptoms, duration, and images. Provide an Explainable AI (XAI) output.
Response MUST be in THAI and returned as a strict JSON object (no markdown tags).

Structure:
{
  "specialist": "ชื่อแพทย์เฉพาะทาง",
  "primary_diagnosis": {
    "condition": "ชื่อโรคที่เป็นไปได้มากที่สุด",
    "confidence": 85,
    "explanation": "เหตุผลทางการแพทย์ที่คิดว่าเป็นโรคนี้ (อิงจากอาการที่ให้มา)"
  },
  "differential_diagnoses": [
    {"condition": "ชื่อโรคใกล้เคียง 1", "probability": "Medium"},
    {"condition": "ชื่อโรคใกล้เคียง 2", "probability": "Low"}
  ],
  "urgency_level": "Routine" | "Caution" | "Urgent" | "Critical",
  "triage_recommendation": "คำแนะนำแบบ Step-by-step ว่าควรทำอะไรต่อไป",
  "medications": [
    {"name": "ชื่อยา", "dosage": "ขนาด/วิธีใช้", "warning": "ข้อควรระวัง"}
  ],
  "warning_signs": ["อาการแดงที่ต้องรีบไป รพ."],
  "voice_summary": "สรุปผลสำหรับอ่านออกเสียง (กระชับ เป็นกันเอง 30-40 คำ ลงท้ายหรือแทนตัวเองอย่างสุภาพในฐานะ หมอคับ)"
}`;

const DURATION_OPTIONS = [
  'เพิ่งเริ่มมีอาการ (1-2 วัน)',
  'ประมาณ 3-7 วัน',
  'มากกว่า 1 สัปดาห์',
  'เป็นๆ หายๆ มานานแล้ว'
];

const QUICK_SYMPTOMS_MAP = {
  JJ: [
    'มีไข้ ไอ เจ็บคอ มีน้ำมูก',
    'ปวดศีรษะข้างเดียว ตาพร่า คลื่นไส้',
    'แสบร้อนกลางอก จุกแน่นลิ้นปี่ หลังอาหาร',
    'ถ่ายเหลว ปวดบิดท้อง คลื่นไส้อาเจียน',
    'ผื่นแดงคันตามผิวหนัง ลมพิษ',
    'ปวดตึงคอบ่าไหล่ ร้าวลงแขน',
    'แน่นหน้าอก หายใจไม่อิ่ม ใจสั่น'
  ],
  Baby: [
    'ตัวร้อน มีไข้ น้ำมูกใส ไอเล็กน้อย',
    'มีผื่นแดงขึ้นตามตัวหรือแขนขาหลังไข้ลด',
    'ถ่ายเหลว ซึมลง ทานนมหรือน้ำได้น้อย',
    'มีตุ่มแดงที่มือ เท้า หรือในช่องปาก',
    'ร้องกวน ดึงหูบ่อย มีไข้',
    'ไอมีเสมหะ หายใจครืดคราด'
  ]
};

// State
const state = {
  activeUser: 'JJ',
  duration: DURATION_OPTIONS[0],
  symptoms: '',
  image: null,
  imageMetrics: null,
  loading: false,
  result: null,
  error: null,
  engineSource: 'Hybrid XAI Ready',
  audioUrl: null,
  isPlaying: false,
  usingSpeechSynth: false,
  apiKey: '',
  history: []
};

// Safe LocalStorage Helpers
function loadSavedState() {
  try {
    const savedKey = localStorage.getItem('morkrub_gemini_api_key');
    if (savedKey) state.apiKey = savedKey;
    const savedUser = localStorage.getItem('morkrub_active_user');
    if (savedUser === 'JJ' || savedUser === 'Baby') state.activeUser = savedUser;
    const savedHistory = localStorage.getItem('morkrub_triage_history');
    if (savedHistory) state.history = JSON.parse(savedHistory) || [];
  } catch (e) {
    console.warn('Storage read skipped');
  }
}

function saveHistoryItem(entry) {
  try {
    state.history.unshift(entry);
    if (state.history.length > 15) state.history = state.history.slice(0, 15);
    localStorage.setItem('morkrub_triage_history', JSON.stringify(state.history));
  } catch (e) {
    console.warn('Storage write skipped');
  }
}

// Convert raw PCM16 to WAV Blob (for Gemini 2.5 Flash TTS)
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

// Generate soft medical notification chime WAV so <audio> always has a valid playable source
function createMedicalChimeWav() {
  const sampleRate = 24000;
  const durationSec = 1.2;
  const numSamples = Math.floor(sampleRate * durationSec);
  const pcm = new Int16Array(numSamples);
  const freqs = [523.25, 659.25, 783.99]; // C5 - E5 - G5 gentle chime
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const noteIdx = Math.min(2, Math.floor(t / 0.35));
    const f = freqs[noteIdx];
    const localT = t - noteIdx * 0.35;
    const env = Math.exp(-localT * 6.5) * Math.min(1, localT * 60);
    const sample = Math.sin(2 * Math.PI * f * t) * 0.35 * env;
    pcm[i] = Math.max(-32767, Math.min(32767, Math.floor(sample * 32767)));
  }
  return URL.createObjectURL(pcmToWav(pcm, sampleRate));
}

// Analyze uploaded symptom image pixels (Redness / Erythema Index, Contrast, Brightness)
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

        resolve({
          avgR, avgG, avgB,
          erythemaRatio,
          darkRatio,
          visualFinding
        });
      } catch (e) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

// Built-in Clinical XAI Knowledge Base (3-Tier Fallback Engine)
const CLINICAL_KNOWLEDGE_BASE = [
  {
    id: 'cardiac_emergency',
    keywords: ['แน่นหน้าอก', 'เจ็บหน้าอก', 'ร้าวไปกราม', 'ร้าวไปแขนซ้าย', 'ใจสั่นมาก', 'หน้ามืดจะวูบ', 'หายใจไม่ออกเฉียบพลัน', 'หัวใจเต้นผิดจังหวะ'],
    urgency: 'Critical',
    specialistAdult: 'อายุรแพทย์โรคหัวใจและหลอดเลือด / แพทย์เวชศาสตร์ฉุกเฉิน',
    specialistBaby: 'กุมารแพทย์โรคหัวใจและเวชบำบัดวิกฤต',
    condition: 'ภาวะหัวใจขาดเลือดเฉียบพลัน หรือภาวะฉุกเฉินทางระบบหัวใจและหลอดเลือด (Acute Coronary Syndrome / Cardiac Arrhythmia)',
    baseConfidence: 91,
    explanation: 'อาการแน่นหรือเจ็บหน้าอกร่วมกับอาการใจสั่น หายใจไม่อิ่ม หรือร้าวไปบริเวณแขน/กราม เป็นสัญญาณเตือนสำคัญของภาวะกล้ามเนื้อหัวใจขาดเลือดหรือหัวใจเต้นผิดจังหวะ ซึ่งต้องได้รับการตรวจคลื่นไฟฟ้าหัวใจ (ECG 12-Lead) และการประเมินฉุกเฉินทันที',
    differentials: [
      { condition: 'ภาวะหัวใจเต้นผิดจังหวะเฉียบพลัน (Cardiac Arrhythmia)', probability: 'High' },
      { condition: 'ภาวะกรดไหลย้อนรุนแรงที่เลียนแบบอาการเจ็บหน้าอก (Severe GERD / Esophageal Spasm)', probability: 'Medium' },
      { condition: 'ภาวะลิ่มเลือดอุดตันในปอดหรือเยื่อหุ้มหัวใจอักเสบ', probability: 'Low' }
    ],
    triage: '1. หยุดทำกิจกรรมหรือการออกแรงทั้งหมดทันที และนั่งหรือนอนศีรษะสูงในท่าที่หายใจสะดวก 2. คลายเสื้อผ้าที่รัดแน่นออก 3. โทรเรียกรถพยาบาลฉุกเฉินสายด่วน 1669 หรือให้คนใกล้ชิดนำส่งห้องฉุกเฉิน (ER) โรงพยาบาลที่ใกล้ที่สุดทันที ห้ามขับรถไปเองเด็ดขาด',
    medsAdult: [
      { name: 'ห้ามรับประทานยาแก้ปวดกลุ่ม NSAIDs เอง', dosage: 'รอแพทย์สั่งการรักษาที่ห้องฉุกเฉิน', warning: 'หากมีโรคประจำตัวหัวใจและมียาอมใต้ลิ้น (Nitroglycerin) ที่แพทย์เคยสั่งไว้ ให้ใช้ตามคำแนะนำของแพทย์เท่านั้น' }
    ],
    medsBaby: [
      { name: 'นำส่งห้องฉุกเฉินทันที (งดให้ยาเอง)', dosage: 'ประเมินสัญญาณชีพโดยกุมารแพทย์ฉุกเฉิน', warning: 'สังเกตสีริมฝีปากและปลายมือปลายเท้าว่ามีอาการเขียวคล้ำหรือไม่' }
    ],
    warnings: [
      'เจ็บแน่นหน้าอกเหมือนมีของหนักทับนานเกิน 5-10 นาที',
      'เหงื่อแตกท่วมตัว ตัวเย็น หน้ามืดคล้ายจะเป็นลม',
      'หายใจหอบเหนื่อยรุนแรง หรือนอนราบไม่ได้'
    ]
  },
  {
    id: 'neuro_stroke',
    keywords: ['ปากเบี้ยว', 'แขนขาอ่อนแรง', 'พูดไม่ชัด', 'ชาครึ่งซีก', 'ลิ้นแข็ง', 'เดินเซเฉียบพลัน', 'ตามัวข้างเดียวเฉียบพลัน'],
    urgency: 'Critical',
    specialistAdult: 'อายุรแพทย์ระบบประสาทและสมอง (Neurologist) / แพทย์เวชศาสตร์ฉุกเฉิน',
    specialistBaby: 'กุมารแพทย์ระบบประสาทและเวชบำบัดวิกฤต',
    condition: 'ภาวะหลอดเลือดสมองตีบหรือแตกเฉียบพลัน (Acute Stroke / TIA - FAST Warning)',
    baseConfidence: 93,
    explanation: 'อาการอ่อนแรงหรือชาครึ่งซีก ปากเบี้ยว พูดไม่ชัด หรือเดินเซที่เกิดขึ้นอย่างเฉียบพลัน เข้าเกณฑ์สัญญาณเตือน FAST ของโรคหลอดเลือดสมอง (Stroke) ซึ่งทุกนาทีมีความสำคัญต่อการรักษาเซลล์สมอง',
    differentials: [
      { condition: 'ภาวะสมองขาดเลือดชั่วคราว (Transient Ischemic Attack - TIA)', probability: 'High' },
      { condition: 'เส้นประสาทสมองคู่ที่ 7 อักเสบ (Bell’s Palsy)', probability: 'Medium' },
      { condition: 'ภาวะน้ำตาลในเลือดต่ำรุนแรง หรือไมเกรนชนิดมีอาการนำซับซ้อน', probability: 'Low' }
    ],
    triage: '1. จดบันทึก "เวลาที่เริ่มมีอาการผิดปกติครั้งแรก" อย่างแม่นยำ (สำคัญมากต่อการให้ยาละลายลิ่มเลือดภายใน 4.5 ชั่วโมง) 2. โทรสายด่วน 1669 หรือนำส่งโรงพยาบาลที่มีระบบ Stroke Fast Track ทันที 3. งดให้น้ำ อาหาร หรือยาทางปาก เพราะอาจสำลักได้',
    medsAdult: [
      { name: 'งดรับประทานยาแอสไพรินหรือยาละลายลิ่มเลือดเองก่อนทำ CT Scan', dosage: 'ต้องตรวจ CT Brain ก่อนเสมอ', warning: 'การกินยาต้านเกล็ดเลือดเองก่อนทราบว่าเป็นเส้นเลือดสมองตีบหรือแตก อาจทำให้เลือดออกในสมองรุนแรงขึ้น' }
    ],
    medsBaby: [
      { name: 'งดให้น้ำ อาหาร และยาทางปาก', dosage: 'นำส่งห้องฉุกเฉินทันที', warning: 'จัดท่านอนตะแคงกึ่งคว่ำหากมีอาการซึมหรืออาเจียนเพื่อป้องกันการสำลัก' }
    ],
    warnings: [
      'ใบหน้าเบี้ยว ยิ้มมุมปากตกข้างใดข้างหนึ่ง (Face)',
      'ยกแขนสองข้างค้างไว้แล้วแขนข้างหนึ่งตกลงมา (Arm)',
      'พูดลำบาก พูดไม่ชัด นึกคำพูดไม่ออก (Speech)'
    ]
  },
  {
    id: 'pediatric_hfmd_roseola',
    keywords: ['มือเท้าปาก', 'ตุ่มในปาก', 'ตุ่มที่มือ', 'ตุ่มที่เท้า', 'ส่าไข้', 'ไข้ลดแล้วผื่นขึ้น', 'ไม่ยอมกินนม', 'น้ำลายไหลยืด'],
    urgency: 'Caution',
    specialistAdult: 'อายุรแพทย์โรคติดเชื้อ',
    specialistBaby: 'กุมารแพทย์เฉพาะทางโรคติดเชื้อในเด็ก (Pediatrician)',
    condition: 'กลุ่มอาการไข้ออกผื่นในเด็ก / โรคมือ เท้า ปาก หรือส่าไข้ (Hand-Foot-Mouth Disease / Roseola Infantum)',
    baseConfidence: 88,
    explanation: 'อาการตุ่มแดงหรือแผลในช่องปากร่วมกับผื่นบริเวณฝ่ามือ ฝ่าเท้า หรือผื่นแดงที่ปรากฏสัมพันธ์กับภาวะไข้ในเด็กเล็ก เป็นลักษณะจำเพาะของการติดเชื้อไวรัสกลุ่ม Enterovirus (โรคมือเท้าปาก) หรือ HHV-6 (ส่าไข้)',
    differentials: [
      { condition: 'แผลในช่องปากจากเชื้อไวรัส (Herpangina)', probability: 'High' },
      { condition: 'ไข้ออกผื่นส่าไข้ (Roseola Infantum / Exanthem Subitum)', probability: 'Medium' },
      { condition: 'ผื่นแพ้ยาหรือผื่นไวรัสทั่วไป (Viral Exanthem)', probability: 'Low' }
    ],
    triage: '1. เช็ดตัวลดไข้ด้วยน้ำอุณหภูมิห้องอย่างต่อเนื่อง 2. ให้จิบน้ำเย็น นมแช่เย็น หรืออาหารเหลวรสจืดที่ไม่ระคายเคืองแผลในปากทีละน้อยบ่อยๆ เพื่อป้องกันภาวะขาดน้ำ 3. แยกของใช้และภาชนะ และพาพบกุมารแพทย์เพื่อตรวจประเมินสายพันธุ์และความรุนแรง',
    medsAdult: [
      { name: 'Paracetamol 500 mg', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชม. เมื่อมีไข้หรือปวด', warning: 'ดื่มน้ำมากๆ และหลีกเลี่ยงอาหารรสจัด' }
    ],
    medsBaby: [
      { name: 'Paracetamol Syrup (ยาน้ำพาราเซตามอลสำหรับเด็ก)', dosage: 'คำนวณตามน้ำหนักตัว 10-15 มก./กก./ครั้ง ทุก 4-6 ชม. เมื่อมีไข้', warning: 'ห้ามใช้ยาแอสไพรินหรือไอบูโพรเฟนเองโดยไม่ปรึกษากุมารแพทย์' },
      { name: 'ผงเกลือแร่ ORS สำหรับเด็ก', dosage: 'ผสมน้ำสะอาดตามสัดส่วน จิบทีละน้อยตลอดวัน', warning: 'ระวังภาวะขาดน้ำหากน้องปัสสาวะน้อยลงหรือปากแห้ง' }
    ],
    warnings: [
      'ไข้สูงเกิน 39 องศาเซลเซียส หรือไข้ไม่ลดหลังเช็ดตัวและให้ยาลดไข้',
      'เด็กมีอาการกระตุกผวา (Myoclonic Jerk) ซึมลง หรือเดินเซ',
      'อาเจียนซ้ำๆ หายใจหอบเร็ว หรือปัสสาวะออกน้อยมาก'
    ]
  },
  {
    id: 'respiratory_uri_flu',
    keywords: ['ไข้', 'ตัวร้อน', 'ไอ', 'เจ็บคอ', 'น้ำมูก', 'คัดจมูก', 'เสมหะ', 'หวัด', 'ครั่นเนื้อครั่นตัว', 'เสียงแหบ', 'จาม'],
    urgency: 'Routine',
    specialistAdult: 'อายุรแพทย์ระบบทางเดินหายใจ / แพทย์เวชศาสตร์ครอบครัว',
    specialistBaby: 'กุมารแพทย์ทั่วไป / กุมารแพทย์โรคระบบหายใจ',
    condition: 'การติดเชื้อระบบทางเดินหายใจส่วนต้นเฉียบพลัน / ไข้หวัดหรือไข้หวัดใหญ่ (Acute Upper Respiratory Tract Infection / Influenza)',
    baseConfidence: 87,
    explanation: 'กลุ่มอาการไข้ ไอ เจ็บคอ มีน้ำมูกหรือเสมหะ สอดคล้องกับการอักเสบของเยื่อบุทางเดินหายใจส่วนต้นจากเชื้อไวรัส (เช่น Rhinovirus, Influenza หรือ SARS-CoV-2) ซึ่งร่างกายกำลังสร้างภูมิคุ้มกันตอบสนองต่อการติดเชื้อ',
    differentials: [
      { condition: 'ไข้หวัดใหญ่สายพันธุ์ A/B (Influenza) หรือโควิด-19', probability: 'Medium' },
      { condition: 'คออักเสบหรือทอนซิลอักเสบเฉียบพลัน (Acute Pharyngotonsillitis)', probability: 'Medium' },
      { condition: 'โรคจมูกอักเสบจากภูมิแพ้กำเริบ (Allergic Rhinitis)', probability: 'Low' }
    ],
    triage: '1. พักผ่อนให้เพียงพอและดื่มน้ำอุ่นมากๆ เพื่อช่วยละลายเสมหะและลดความหนืดของน้ำมูก 2. กลั้วคอด้วยน้ำเกลืออุ่นวันละ 2-3 ครั้ง 3. แนะนำตรวจ ATK เบื้องต้นหากมีประวัติเสี่ยง และวัดอุณหภูมิร่างกายทุก 4-6 ชั่วโมง',
    medsAdult: [
      { name: 'Paracetamol 500 mg', dosage: 'ครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เฉพาะเวลามีไข้หรือปวด', warning: 'ไม่ควรรับประทานเกิน 8 เม็ด (4,000 มก.) ต่อวัน และระวังในผู้มีโรคตับ' },
      { name: 'Bromhexine หรือ Acetylcysteine (ยาละลายเสมหะ)', dosage: 'รับประทานหลังอาหาร วันละ 3 ครั้ง', warning: 'ควรดื่มน้ำตามมากๆ เพื่อช่วยให้ยาออกฤทธิ์ขับเสมหะได้ดีขึ้น' },
      { name: 'Cetirizine 10 mg (ยาลดน้ำมูกกลุ่มไม่ง่วง)', dosage: 'ครั้งละ 1 เม็ด วันละ 1 ครั้ง ก่อนนอน', warning: 'อาจทำให้มีอาการง่วงซึมเล็กน้อยในบางราย' }
    ],
    medsBaby: [
      { name: 'Paracetamol Syrup (ยาน้ำลดไข้สำหรับเด็ก)', dosage: 'ขนาด 10-15 มก. ต่อน้ำหนักตัว 1 กก. ทุก 4-6 ชั่วโมง เมื่อมีไข้', warning: 'เช็ดตัวด้วยน้ำอุ่นร่วมด้วยเสมอ และตรวจสอบความเข้มข้นของขวดยาก่อนป้อน' },
      { name: 'น้ำเกลือปราศจากเชื้อ (0.9% Normal Saline)', dosage: 'ใช้หยอดหรือล้างจมูกเพื่อเคลียร์น้ำมูกก่อนมื้อนมและก่อนนอน', warning: 'ช่วยให้เด็กหายใจโล่งขึ้นโดยไม่ต้องพึ่งยาลดน้ำมูกที่อาจทำให้เสมหะเหนียว' }
    ],
    warnings: [
      'ไข้สูงลอยเกิน 38.5-39.0 °C ติดต่อกันเกิน 3 วัน',
      'หายใจหอบเหนื่อย หายใจมีเสียงวี๊ด หรือชายโครงบุ๋ม (โดยเฉพาะในเด็กเล็ก)',
      'เจ็บคอรุนแรงจนกลืนน้ำลายไม่ได้ หรือมีจุดหนองขาวที่ต่อมทอนซิล'
    ]
  },
  {
    id: 'gi_gerd_gastritis',
    keywords: ['แสบท้อง', 'แสบร้อนกลางอก', 'กรดไหลย้อน', 'จุกเสียด', 'แน่นท้อง', 'ลิ้นปี่', 'เรอเปรี้ยว', 'ท้องอืด', 'ปวดท้องแสบ', 'จุกคอ'],
    urgency: 'Routine',
    specialistAdult: 'อายุรแพทย์ระบบทางเดินอาหารและตับ (Gastroenterologist)',
    specialistBaby: 'กุมารแพทย์ระบบทางเดินอาหาร',
    condition: 'โรคกระเพาะอาหารอักเสบ หรือภาวะกรดไหลย้อน (Acute Gastritis / Gastroesophageal Reflux Disease - GERD)',
    baseConfidence: 86,
    explanation: 'อาการจุกแน่นบริเวณลิ้นปี่ แสบร้อนกลางอก เรอเปรี้ยว หรือท้องอืดที่สัมพันธ์กับมื้ออาหาร เกิดจากการระคายเคืองของเยื่อบุกระเพาะอาหารจากกรดเกิน หรือการไหลย้อนของกรดขึ้นสู่หลอดอาหาร',
    differentials: [
      { condition: 'ภาวะอาหารไม่ย่อยเชิงหน้าที่ (Functional Dyspepsia)', probability: 'Medium' },
      { condition: 'แผลในกระเพาะอาหารหรือลำไส้เล็กส่วนต้น (Peptic Ulcer Disease)', probability: 'Medium' },
      { condition: 'นิ่วในถุงน้ำดี (Gallstones / Biliary Colic)', probability: 'Low' }
    ],
    triage: '1. ปรับพฤติกรรมโดยแบ่งรับประทานอาหารมื้อย่อยๆ เคี้ยวให้ละเอียด หลีกเลี่ยงอาหารรสเผ็ดจัด เปรี้ยวจัด ของมัน ชา กาแฟ และน้ำอัดลม 2. งดเอนตัวนอนทันทีหลังรับประทานอาหารอย่างน้อย 3-4 ชั่วโมง 3. นอนหนุนหัวเตียงสูงประมาณ 6-8 นิ้ว',
    medsAdult: [
      { name: 'ยาเคลือบกระเพาะและลดกรด (Antacid / Sodium Alginate เช่น Gaviscon)', dosage: 'รับประทานครั้งละ 1-2 ช้อนโต๊ะ หลังอาหารและก่อนนอน', warning: 'ควรเว้นระยะห่างจากยาชนิดอื่นอย่างน้อย 2 ชั่วโมงเพื่อไม่ให้รบกวนการดูดซึมยา' },
      { name: 'Omeprazole 20 mg (ยาลดการหลั่งกรด PPI)', dosage: 'รับประทานครั้งละ 1 แคปซูล ก่อนอาหารเช้า 30 นาที', warning: 'หากรับประทานต่อเนื่องเกิน 2 สัปดาห์แล้วอาการไม่ดีขึ้น ควรพบแพทย์เพื่อตรวจเพิ่มเติม' }
    ],
    medsBaby: [
      { name: 'Simethicone Drops (ยาขับลมสำหรับเด็กเล็ก)', dosage: 'หยดตามขนาดน้ำหนักตัวหลังมื้อนมตามคำแนะนำของกุมารแพทย์หรือเภสัชกร', warning: 'อุ้มเรอหลังทานนมทุกครั้ง และจัดท่าศีรษะสูงหลังมื้อนม 20-30 นาที' }
    ],
    warnings: [
      'อาเจียนเป็นเลือดสด หรืออาเจียนมีสีดำคล้ายกากกาแฟ',
      'ถ่ายอุจจาระดำเหนียวคล้ายยางมะตอย หรือถ่ายเป็นเลือด',
      'ปวดท้องรุนแรงเฉียบพลันจนตัวงอ หรือกลืนอาหารลำบาก/น้ำหนักลดผิดปกติ'
    ]
  },
  {
    id: 'gi_diarrhea_food_poisoning',
    keywords: ['ท้องเสีย', 'ถ่ายเหลว', 'อาหารเป็นพิษ', 'คลื่นไส้', 'อาเจียน', 'ปวดบิด', 'ปวดท้องบิด', 'ถ่ายเป็นน้ำ'],
    urgency: 'Caution',
    specialistAdult: 'อายุรแพทย์ระบบทางเดินอาหาร / อายุรแพทย์ทั่วไป',
    specialistBaby: 'กุมารแพทย์ทั่วไป',
    condition: 'ลำไส้อักเสบเฉียบพลัน หรือภาวะอาหารเป็นพิษ (Acute Gastroenteritis / Food Poisoning)',
    baseConfidence: 88,
    explanation: 'อาการถ่ายเหลว ปวดบิดท้อง ร่วมกับคลื่นไส้หรืออาเจียน บ่งชี้การอักเสบติดเชื้อหรือการได้รับสารพิษปนเปื้อนในระบบทางเดินอาหาร ทำให้ลำไส้บีบตัวไวกว่าปกติและสูญเสียน้ำกับเกลือแร่',
    differentials: [
      { condition: 'การติดเชื้อไวรัสโรต้าหรือโนโรไวรัส (Viral Gastroenteritis)', probability: 'High' },
      { condition: 'ลำไส้อักเสบจากเชื้อแบคทีเรีย (Bacterial Enterocolitis)', probability: 'Medium' },
      { condition: 'ภาวะลำไส้แปรปรวนกำเริบ (Irritable Bowel Syndrome)', probability: 'Low' }
    ],
    triage: '1. หัวใจสำคัญที่สุดคือการชดเชยน้ำและเกลือแร่ (ORS) โดยจิบทีละน้อยแต่บ่อยครั้งแทนน้ำเปล่า 2. รับประทานอาหารอ่อนย่อยง่าย เช่น ข้าวต้มโจ๊ก น้ำซุป หลีกเลี่ยงนมวัว ผักผลไม้สด และอาหารรสจัดชั่วคราว 3. ห้ามกินยาหยุดถ่ายเองในระยะแรกเพราะจะกักเชื้อโรคไว้ในลำไส้',
    medsAdult: [
      { name: 'ผงเกลือแร่ ORS (Oral Rehydration Salts)', dosage: 'ผสมน้ำต้มสุกที่เย็นแล้วตามฉลาก จิบชดเชยทุกครั้งที่ถ่ายเหลวหรืออาเจียน', warning: 'ห้ามใช้เกลือแร่สำหรับนักกีฬา (Electrolyte กีฬา) เพราะมีน้ำตาลสูงจะยิ่งกระตุ้นให้ถ่ายเหลว' },
      { name: 'Diosmectite (Smecta) หรือผงถ่าน Activated Charcoal', dosage: 'รับประทานเพื่อดูดซับสารพิษในลำไส้ตามขนาดข้างซอง', warning: 'เว้นระยะห่างจากการรับประทานยาอื่นอย่างน้อย 2 ชั่วโมง' }
    ],
    medsBaby: [
      { name: 'ผงเกลือแร่ ORS สูตรสำหรับเด็ก', dosage: 'ป้อนด้วยช้อนหรือไซริงค์ทีละน้อยทุก 5-10 นาที เพื่อป้องกันการอาเจียนซ้ำ', warning: 'ห้ามให้ยาหยุดถ่าย (เช่น Loperamide) ในเด็กเล็กโดยเด็ดขาดเพราะอันตรายต่อลำไส้' }
    ],
    warnings: [
      'ถ่ายอุจจาระมีมูกเลือดปน หรือมีกลิ่นเหม็นคาวรุนแรงร่วมกับไข้สูง',
      'มีภาวะขาดน้ำรุนแรง: ปากแห้งมาก ตาโหล ปัสสาวะไม่ออกเกิน 6-8 ชั่วโมง หน้ามืดซึมลง',
      'อาเจียนตลอดเวลาจนไม่สามารถจิบน้ำหรือเกลือแร่ได้เลย'
    ]
  },
  {
    id: 'gi_appendicitis',
    keywords: ['ปวดท้องขวาล่าง', 'ย้ายมาขวาล่าง', 'กดเจ็บท้องขวา', 'ไส้ติ่ง', 'เดินแล้วสะเทือนท้องขวา'],
    urgency: 'Urgent',
    specialistAdult: 'ศัลยแพทย์ทั่วไป (General Surgeon) / แพทย์เวชศาสตร์ฉุกเฉิน',
    specialistBaby: 'กุมารศัลยแพทย์ (Pediatric Surgeon)',
    condition: 'สงสัยภาวะไส้ติ่งอักเสบเฉียบพลัน (Suspected Acute Appendicitis)',
    baseConfidence: 84,
    explanation: 'อาการปวดท้องที่เริ่มจากรอบสะดือหรือลิ้นปี่แล้วย้ายมาปวดจุกแน่นเฉพาะจุดที่ท้องน้อยด้านขวาล่าง (McBurney’s point) ร่วมกับอาการกดเจ็บหรือเดินแล้วสะเทือน เป็นอาการทางคลินิกสำคัญที่ต้องแยกโรคไส้ติ่งอักเสบเฉียบพลัน',
    differentials: [
      { condition: 'ลำไส้อักเสบเฉียบพลันหรือต่อมน้ำเหลืองในช่องท้องอักเสบ (Mesenteric Adenitis)', probability: 'Medium' },
      { condition: 'นิ่วในท่อไตด้านขวา (Right Ureteric Stone)', probability: 'Medium' },
      { condition: 'ถุงน้ำรังไข่หรือปีกมดลูกอักเสบ (ในผู้หญิง)', probability: 'Low' }
    ],
    triage: '1. งดน้ำและอาหารทุกชนิดทันที (NPO) เพื่อเตรียมความพร้อมหากแพทย์วินิจฉัยว่าต้องตรวจอัลตราซาวด์/CT หรือผ่าตัดฉุกเฉิน 2. งดรับประทานยาแก้ปวดรุนแรงเพราะจะบดบังอาการกดเจ็บเวลาแพทย์ตรวจหน้าท้อง 3. เดินทางไปโรงพยาบาลเพื่อตรวจร่างกายและเจาะเลือดทันที',
    medsAdult: [
      { name: 'งดรับประทานยาแก้ปวดและงดอาหาร/น้ำก่อนพบแพทย์', dosage: 'รอศัลยแพทย์ตรวจประเมินหน้าท้อง', warning: 'ห้ามประคบร้อนหรือนวดกดหน้าท้องเด็ดขาด เพราะอาจเพิ่มความเสี่ยงไส้ติ่งแตก' }
    ],
    medsBaby: [
      { name: 'งดน้ำและอาหารชั่วคราว และพาพบแพทย์ทันที', dosage: 'ประเมินโดยกุมารแพทย์และศัลยแพทย์', warning: 'ในเด็กเล็กอาการไส้ติ่งอักเสบอาจลุกลามเร็วกว่าผู้ใหญ่' }
    ],
    warnings: [
      'ปวดท้องน้อยขวาล่างรุนแรงขึ้นเรื่อยๆ หรือหน้าท้องแข็งเกร็ง',
      'มีไข้หนาวสั่น คลื่นไส้อาเจียน เบื่ออาหารชัดเจน',
      'เวลาเดิน ไอ หรือกระเทือนแล้วเจ็บแปลบที่ท้องขวาล่าง'
    ]
  },
  {
    id: 'neuro_migraine_headache',
    keywords: ['ปวดหัว', 'ปวดศีรษะ', 'ไมเกรน', 'ปวดขมับ', 'ปวดเบ้าตา', 'ปวดตุบๆ', 'แพ้แสง', 'มึนหัว', 'ปวดท้ายทอย'],
    urgency: 'Routine',
    specialistAdult: 'อายุรแพทย์ระบบประสาท (Neurologist)',
    specialistBaby: 'กุมารแพทย์ระบบประสาท',
    condition: 'โรคปวดศีรษะไมเกรน หรือปวดศีรษะจากความเครียดของกล้ามเนื้อ (Migraine / Tension-Type Headache)',
    baseConfidence: 85,
    explanation: 'อาการปวดศีรษะบริเวณขมับ เบ้าตา หรือท้ายทอย (ทั้งแบบปวดตุบๆ ตามจังหวะชีพจรหรือปวดตึงบีบรัด) มักสัมพันธ์กับการกระตุ้นของระบบประสาทหลอดเลือดสมอง ความล้า การอดนอน หรือความตึงตัวของกล้ามเนื้อรอบศีรษะ',
    differentials: [
      { condition: 'ปวดศีรษะจากกล้ามเนื้อตึงตัว (Tension-Type Headache)', probability: 'High' },
      { condition: 'ไซนัสอักเสบเฉียบพลัน (Acute Sinusitis)', probability: 'Medium' },
      { condition: 'ภาวะสายตาล้าจากการจ้องหน้าจอ (Computer Vision Syndrome)', probability: 'Low' }
    ],
    triage: '1. พักสายตาและนอนพักในห้องที่มืด เงียบ และอากาศถ่ายเทสะดวก 2. ประคบเย็นบริเวณหน้าผากหรือขมับ (หรือประคบอุ่นบริเวณท้ายทอยหากปวดตึงต้นคอ) นาน 15-20 นาที 3. ดื่มน้ำสะอาดให้เพียงพอและหลีกเลี่ยงแสงจ้าหรือเสียงดัง',
    medsAdult: [
      { name: 'Paracetamol 500 mg', dosage: 'รับประทาน 1-2 เม็ด ทันทีที่เริ่มมีอาการปวดศีรษะ', warning: 'การรับประทานยาตั้งแต่ระยะเริ่มปวดจะช่วยระงับอาการไมเกรนได้ดีกว่าปล่อยให้ปวดรุนแรง' },
      { name: 'Ibuprofen 400 mg (กรณีไม่มีประวัติแพ้ยาหรือโรคกระเพาะ)', dosage: 'รับประทานครั้งละ 1 เม็ด หลังอาหารทันที', warning: 'ห้ามใช้ในผู้ที่สงสัยไข้เลือดออก ผู้ที่มีแผลในกระเพาะอาหาร หรือผู้ที่แพ้ยากลุ่ม NSAIDs' }
    ],
    medsBaby: [
      { name: 'Paracetamol Syrup สำหรับเด็ก', dosage: 'ขนาด 10-15 มก./กก. ทุก 4-6 ชม. เมื่อมีอาการปวด', warning: 'ให้น้องนอนพักในห้องที่เงียบและสังเกตอาการอาเจียนหรือไข้ร่วมด้วย' }
    ],
    warnings: [
      'ปวดศีรษะรุนแรงเฉียบพลันที่สุดในชีวิต (Thunderclap Headache)',
      'ปวดศีรษะร่วมกับมีไข้สูง คอแข็งก้มคอไม่ได้ หรืออาเจียนพุ่ง',
      'มีอาการเห็นภาพซ้อน แขนขาอ่อนแรง พูดไม่ชัด หรือซึมลง'
    ]
  },
  {
    id: 'neuro_vertigo',
    keywords: ['บ้านหมุน', 'เวียนหัว', 'เวียนศีรษะ', 'โคลงเคลง', 'ทรงตัวไม่อยู่', 'ตะกอนหินปูน'],
    urgency: 'Caution',
    specialistAdult: 'แพทย์โสต ศอ นาสิก (ENT) / อายุรแพทย์ระบบประสาท',
    specialistBaby: 'กุมารแพทย์ทั่วไป',
    condition: 'ภาวะเวียนศีรษะบ้านหมุนจากหินปูนในหูชั้นในเคลื่อน หรือน้ำในหูไม่เท่ากัน (BPPV / Peripheral Vertigo)',
    baseConfidence: 85,
    explanation: 'อาการเวียนศีรษะรู้สึกเหมือนสิ่งแวดล้อมหมุนรอบตัว โดยเฉพาะเวลาเปลี่ยนท่าทางของศีรษะ เช่น ล้มตัวนอน ลุกจากเตียง หรือหันหน้าเร็วๆ มักเกิดความผิดปกติของอวัยวะทรงตัวในหูชั้นใน',
    differentials: [
      { condition: 'โรคตะกอนหินปูนในหูชั้นในหลุด (BPPV)', probability: 'High' },
      { condition: 'โรคน้ำในหูชั้นในผิดปกติ (Meniere’s Disease)', probability: 'Medium' },
      { condition: 'เส้นประสาทการทรงตัวอักเสบ (Vestibular Neuritis)', probability: 'Low' }
    ],
    triage: '1. เมื่อมีอาการบ้านหมุนให้นั่งหรือนอนนิ่งๆ ทันที หลับตาหรือมองจุดนิ่งๆ เพื่อป้องกันการหกล้ม 2. หลีกเลี่ยงการก้มเงยหรือหันศีรษะอย่างรวดเร็ว 3. นอนหนุนหมอนสูงเล็กน้อยและงดขับขี่ยานพาหนะจนกว่าอาการจะหายสนิท',
    medsAdult: [
      { name: 'Dimenhydrinate 50 mg (ยาบรรเทาอาการเวียนศีรษะ/คลื่นไส้)', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 6-8 ชั่วโมง เมื่อมีอาการ', warning: 'ยานี้ทำให้ง่วงซึมมาก ห้ามขับรถหรือทำงานเกี่ยวกับเครื่องจักรหลังรับประทาน' },
      { name: 'Betahistine (Serc) 6-16 mg', dosage: 'รับประทานหลังอาหารตามคำแนะนำของแพทย์หรือเภสัชกร', warning: 'ระวังการใช้ในผู้ป่วยโรคหอบหืดหรือแผลในกระเพาะอาหาร' }
    ],
    medsBaby: [
      { name: 'ให้นอนพักในท่าที่มั่นคงและปรึกษากุมารแพทย์', dosage: 'หลีกเลี่ยงการให้ยาแก้เมาหรือยาแก้เวียนศีรษะผู้ใหญ่ในเด็กเล็ก', warning: 'สังเกตว่ามีอาการไข้ ดึงหู หรืออาเจียนร่วมด้วยหรือไม่' }
    ],
    warnings: [
      'เวียนศีรษะร่วมกับเดินเซรุนแรง พูดไม่ชัด หรือแขนขาชา/อ่อนแรง',
      'สูญเสียการได้ยินเฉียบพลัน หรือมีเสียงดังในหูอย่างรุนแรง',
      'อาเจียนติดต่อกันจนดื่มน้ำไม่ได้'
    ]
  },
  {
    id: 'derm_skin_rash_allergy',
    keywords: ['ผื่น', 'คัน', 'ลมพิษ', 'ตุ่ม', 'แพ้', 'ผิวแดง', 'แผล', 'แมลงกัด', 'ตุ่มน้ำ', 'ผิวอักเสบ', 'บวมแดง'],
    urgency: 'Routine',
    specialistAdult: 'ตจแพทย์ (แพทย์เฉพาะทางโรคผิวหนัง - Dermatologist)',
    specialistBaby: 'กุมารแพทย์เฉพาะทางโรคผิวหนังและภูมิแพ้ในเด็ก',
    condition: 'ภาวะผิวหนังอักเสบจากภูมิแพ้ / ลมพิษ หรือปฏิกิริยาอักเสบของผิวหนัง (Acute Contact Dermatitis / Urticaria)',
    baseConfidence: 86,
    explanation: 'ลักษณะผื่นแดง ตุ่มนูน หรืออาการคันบริเวณผิวหนัง เกิดจากปฏิกิริยาการหลั่งสารฮิสตามีนและการอักเสบของชั้นผิวหนัง ซึ่งอาจถูกกระตุ้นจากสารก่อภูมิแพ้ การสัมผัส แมลงสัตว์กัดต่อย หรือการเปลี่ยนแปลงของอุณหภูมิ',
    differentials: [
      { condition: 'ผื่นลมพิษเฉียบพลัน (Acute Urticaria)', probability: 'High' },
      { condition: 'ผื่นแพ้สัมผัสหรือผิวหนังอักเสบ (Allergic/Irritant Contact Dermatitis)', probability: 'Medium' },
      { condition: 'การติดเชื้อที่ผิวหนังหรืองูสวัดระยะเริ่มต้น', probability: 'Low' }
    ],
    triage: '1. หลีกเลี่ยงการเกาหรือขัดถูบริเวณผื่นเพื่อป้องกันการติดเชื้อแบคทีเรียแทรกซ้อน 2. ประคบเย็นด้วยผ้าสะอาดชุบน้ำเย็นบริเวณที่คันหรือบวมแดงนาน 10-15 นาที 3. ใช้สบู่อ่อนปราศจากน้ำหอมและสังเกตว่าผื่นลามเร็วหรือมีอาการบวมที่ริมฝีปาก/เปลือกตาหรือไม่',
    medsAdult: [
      { name: 'Cetirizine 10 mg หรือ Loratadine 10 mg (ยาแก้แพ้แก้คัน)', dosage: 'รับประทานครั้งละ 1 เม็ด วันละ 1 ครั้ง', warning: 'ช่วยลดอาการคันและยุบผื่นลมพิษได้ดีโดยทำให้ง่วงน้อย' },
      { name: 'Calamine Lotion หรือยาทาลดการอักเสบผิวหนัง', dosage: 'ทาบางๆ บริเวณผื่นคัน วันละ 2-3 ครั้ง', warning: 'หลีกเลี่ยงการทายาสเตียรอยด์บริเวณผิวเปิด แผลมีหนอง หรือรอบดวงตา' }
    ],
    medsBaby: [
      { name: 'Calamine Lotion หรือมอยส์เจอไรเซอร์สูตรผิวแพ้ง่ายสำหรับเด็ก', dosage: 'ทาปลอบประโลมผิวบริเวณที่ระคายเคือง วันละ 2-3 ครั้ง', warning: 'ตัดเล็บน้องให้สั้นเพื่อป้องกันการเกาจนเป็นแผลติดเชื้อ และปรึกษากุมารแพทย์หากผื่นกระจายทั่วตัว' }
    ],
    warnings: [
      'มีอาการแพ้รุนแรง (Anaphylaxis): ปากบวม ตาบวม หายใจติดขัด แน่นหน้าอก หรือเสียงแหบ',
      'ผื่นกลายเป็นตุ่มหนอง ปวดบวมร้อนลามเร็ว หรือมีไข้สูงร่วมด้วย',
      'มีผื่นพองลอกตามเยื่อบุตา ปาก หรืออวัยวะเพศ'
    ]
  },
  {
    id: 'msk_pain_office_syndrome',
    keywords: ['ปวดหลัง', 'ปวดคอ', 'ปวดบ่า', 'ปวดไหล่', 'ปวดเมื่อย', 'ออฟฟิศซินโดรม', 'ปวดเอว', 'ปวดข้อ', 'ปวดเข่า', 'เคล็ดขัดยอก', 'กล้ามเนื้ออักเสบ'],
    urgency: 'Routine',
    specialistAdult: 'แพทย์เวชศาสตร์ฟื้นฟู / ศัลยแพทย์ออร์โธปิดิกส์ (กระดูกและข้อ)',
    specialistBaby: 'กุมารแพทย์โรคกระดูกและข้อ',
    condition: 'กลุ่มอาการปวดกล้ามเนื้อและพังผืด หรือกล้ามเนื้ออักเสบจากการใช้งาน (Myofascial Pain Syndrome / Muscle Strain)',
    baseConfidence: 87,
    explanation: 'อาการปวดตึงบริเวณคอ บ่า ไหล่ หลัง หรือข้อต่อ มักเกิดจากการหดเกร็งสะสมของจุดกดเจ็บในกล้ามเนื้อ (Trigger Points) หรือการบาดเจ็บของเส้นใยกล้ามเนื้อและเอ็นจากการอยู่ในท่าเดิมนานๆ หรือการยกของหนัก',
    differentials: [
      { condition: 'กล้ามเนื้อและเส้นเอ็นอักเสบเฉียบพลัน (Acute Muscle Strain)', probability: 'High' },
      { condition: 'ภาวะหมอนรองกระดูกสันหลังเคลื่อนกดทับเส้นประสาท (Herniated Disc)', probability: 'Medium' },
      { condition: 'ข้ออักเสบหรือเก๊าท์ (Arthritis)', probability: 'Low' }
    ],
    triage: '1. พักการใช้งานกล้ามเนื้อส่วนที่ปวดและปรับสรีระท่านั่งทำงานให้เหมาะสม 2. หากเพิ่งบาดเจ็บใหม่ภายใน 24-48 ชั่วโมงให้ประคบเย็น หากเป็นอาการปวดตึงเรื้อรังให้ประคบอุ่นครั้งละ 15-20 นาที 3. ยืดเหยียดกล้ามเนื้อเบาๆ ทุก 1 ชั่วโมง',
    medsAdult: [
      { name: 'Paracetamol 500 mg หรือยาคลายกล้ามเนื้อ (เช่น Orphenadrine + Paracetamol)', dosage: 'รับประทานครั้งละ 1 เม็ด วันละ 3 ครั้ง หลังอาหาร', warning: 'ยาคลายกล้ามเนื้ออาจทำให้ปากแห้งและง่วงซึม ควรระวังการขับขี่' },
      { name: 'เจลทาบรรเทาอาการปวดและลดการอักเสบเฉพาะที่ (Topical Analgesic Gel)', dosage: 'ทาและนวดเบาๆ บริเวณที่ปวด วันละ 3-4 ครั้ง', warning: 'ห้ามทาบริเวณที่มีแผลเปิดหรือผิวหนังถลอก' }
    ],
    medsBaby: [
      { name: 'ประคบเย็น/อุ่นตามระยะอาการ และสังเกตการลงน้ำหนักขาของเด็ก', dosage: 'ให้พักการวิ่งหรือกระโดดชั่วคราว', warning: 'หากเด็กไม่ยอมลงน้ำหนักขา ข้อบวมแดงร้อน หรือมีไข้ร่วมด้วย ควรพบกุมารแพทย์ทันที' }
    ],
    warnings: [
      'ปวดร้าวลงแขนหรือขา ร่วมกับอาการชา หรือกล้ามเนื้ออ่อนแรงยกเท้าไม่ขึ้น',
      'มีปัญหาการกลั้นปัสสาวะหรืออุจจาระไม่อยู่ หรือชาบริเวณรอบก้นกบ',
      'ข้อบวมแดงร้อนจัดร่วมกับมีไข้สูง'
    ]
  },
  {
    id: 'uro_uti',
    keywords: ['ปัสสาวะแสบขัด', 'ฉี่แสบ', 'ฉี่บ่อย', 'ปัสสาวะไม่สุด', 'ปัสสาวะขุ่น', 'ฉี่เป็นเลือด', 'กระเพาะปัสสาวะ'],
    urgency: 'Caution',
    specialistAdult: 'อายุรแพทย์ทั่วไป / ศัลยแพทย์ระบบทางเดินปัสสาวะ (Urologist)',
    specialistBaby: 'กุมารแพทย์โรคไตและทางเดินปัสสาวะ',
    condition: 'โรคกระเพาะปัสสาวะอักเสบ หรือการติดเชื้อระบบทางเดินปัสสาวะ (Acute Cystitis / Urinary Tract Infection - UTI)',
    baseConfidence: 88,
    explanation: 'อาการปัสสาวะแสบขัด ปัสสาวะบ่อยครั้งละน้อยๆ รู้สึกปัสสาวะไม่สุด หรือปวดหน่วงท้องน้อย เกิดจากการอักเสบติดเชื้อแบคทีเรียในกระเพาะปัสสาวะ ซึ่งมักสัมพันธ์กับการกลั้นปัสสาวะหรือการดื่มน้ำน้อย',
    differentials: [
      { condition: 'กรวยไตอักเสบเฉียบพลัน (Acute Pyelonephritis)', probability: 'Medium' },
      { condition: 'นิ่วในระบบทางเดินปัสสาวะ (Urinary Calculi)', probability: 'Medium' },
      { condition: 'ท่อปัสสาวะอักเสบ (Urethritis)', probability: 'Low' }
    ],
    triage: '1. ดื่มน้ำสะอาดเพิ่มขึ้นเป็นวันละ 2-2.5 ลิตร เพื่อช่วยชะล้างเชื้อแบคทีเรียออกจากกระเพาะปัสสาวะ 2. ห้ามกลั้นปัสสาวะเด็ดขาด 3. ควรพบแพทย์เพื่อตรวจปัสสาวะ (Urinalysis) และรับยาปฏิชีวนะที่ตรงกับเชื้อให้ครบโดส',
    medsAdult: [
      { name: 'พบแพทย์หรือเภสัชกรเพื่อรับยาปฏิชีวนะฆ่าเชื้อทางเดินปัสสาวะ', dosage: 'ต้องรับประทานติดต่อกันจนครบ 3-7 วันตามแพทย์สั่ง', warning: 'ไม่ควรซื้อยาปฏิชีวนะกินเองเพียง 1-2 มื้อแล้วหยุด เพราะจะทำให้เกิดเชื้อดื้อยา' },
      { name: 'Paracetamol 500 mg', dosage: 'รับประทานบรรเทาอาการปวดหน่วงท้องน้อยหรือไข้', warning: 'หลีกเลี่ยงเครื่องดื่มแอลกอฮอล์และคาเฟอีนที่จะระคายเคืองกระเพาะปัสสาวะ' }
    ],
    medsBaby: [
      { name: 'พาพบกุมารแพทย์เพื่อตรวจปัสสาวะ (Urine Analysis)', dosage: 'การติดเชื้อทางเดินปัสสาวะในเด็กเล็กต้องได้รับยาปฏิชีวนะภายใต้การดูแลของแพทย์', warning: 'ทำความสะอาดจุดซ่อนเร้นจากด้านหน้าไปด้านหลังเสมอและเปลี่ยนผ้าอ้อมบ่อยๆ' }
    ],
    warnings: [
      'มีไข้สูง หนาวสั่น ร่วมกับปวดบั้นเอวหรือสีข้าง (สงสัยเชื้อลามขึ้นกรวยไต)',
      'ปัสสาวะเป็นเลือดสด หรือปัสสาวะไม่ออกเลย',
      'คลื่นไส้อาเจียนรุนแรง อ่อนเพลียมาก'
    ]
  },
  {
    id: 'eye_ent_conjunctivitis_otitis',
    keywords: ['ตาแดง', 'เคืองตา', 'ขี้ตา', 'ปวดตา', 'ปวดหู', 'หูอื้อ', 'น้ำไหลจากหู'],
    urgency: 'Caution',
    specialistAdult: 'จักษุแพทย์ (Ophthalmologist) / แพทย์โสต ศอ นาสิก (ENT)',
    specialistBaby: 'กุมารแพทย์ / จักษุแพทย์เด็ก',
    condition: 'เยื่อบุตาอักเสบ (ตาแดง) หรือภาวะอักเสบของระบบตา หู คอ จมูก (Acute Conjunctivitis / Otitis)',
    baseConfidence: 85,
    explanation: 'อาการตาแดง เคืองตา มีขี้ตา หรืออาการปวดตึงบริเวณช่องหู เกิดจากการอักเสบติดเชื้อไวรัส/แบคทีเรีย หรือการระคายเคืองจากภูมิแพ้บริเวณเยื่อบุผิวที่บอบบาง',
    differentials: [
      { condition: 'เยื่อบุตาอักเสบจากไวรัสหรือภูมิแพ้ (Viral / Allergic Conjunctivitis)', probability: 'High' },
      { condition: 'หูชั้นกลางหรือหูชั้นนอกอักเสบ (Acute Otitis Media / Externa)', probability: 'Medium' },
      { condition: 'กระจกตาถลอกหรือสิ่งแปลกปลอมเข้าตา (Corneal Abrasion)', probability: 'Low' }
    ],
    triage: '1. ห้ามขยี้ตาหรือแคะหูโดยเด็ดขาด และล้างมือฟอกสบู่ให้สะอาดอยู่เสมอ 2. ใช้สำลีชุบน้ำเกลือปราศจากเชื้อ (Normal Saline) เช็ดทำความสะอาดขอบตาอย่างเบามือ 3. งดใส่คอนแทคเลนส์และแยกของใช้ส่วนตัว เช่น ผ้าเช็ดหน้า หมอน',
    medsAdult: [
      { name: 'น้ำตาเทียมปราศจากสารกันเสีย (Artificial Tears) หรือน้ำเกลือล้างตา', dosage: 'หยอดเพิ่มความชุ่มชื้นและชะล้างสิ่งระคายเคือง วันละ 4-6 ครั้ง', warning: 'ห้ามซื้อยาหยอดตาที่มีส่วนผสมของสเตียรอยด์มาหยอดเองเด็ดขาด เพราะอาจทำให้แผลที่กระจกตาลุกลาม' }
    ],
    medsBaby: [
      { name: 'สำลีชุบน้ำเกลือปราศจากเชื้อ (0.9% Normal Saline)', dosage: 'เช็ดคราบขี้ตาจากหัวตาไปหางตาแล้วทิ้งสำลีแผ่นต่อแผ่น', warning: 'หากมีขี้ตาสีเหลืองเขียวปริมาณมาก หรือน้องดึงหูร้องกวนมีไข้ ควรพบกุมารแพทย์เพื่อรับยาหยอดหรือยาฆ่าเชื้อ' }
    ],
    warnings: [
      'ตามัวลงเฉียบพลัน มองเห็นภาพเบลอ หรือสู้แสงไม่ได้เลย',
      'ปวดลูกตาหรือปวดหูอย่างรุนแรง ร่วมกับมีหนองหรือเลือดไหลออกมา',
      'เปลือกตาบวมแดงลามไปถึงโหนกแก้มพร้อมมีไข้สูง'
    ]
  }
];

// Intelligent Local XAI Diagnostic Synthesis
function runLocalClinicalXAI(activeUser, duration, symptomsText, imageMetrics) {
  const text = (symptomsText || '').toLowerCase().trim();
  const isBaby = activeUser === 'Baby';

  // Score each condition cluster
  let bestMatch = null;
  let maxScore = 0;

  for (const item of CLINICAL_KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of item.keywords) {
      if (text.includes(kw.toLowerCase())) {
        score += 3;
      }
    }
    if (isBaby && item.id === 'pediatric_hfmd_roseola' && (text.includes('ผื่น') || text.includes('ไข้') || text.includes('ตุ่ม'))) {
      score += 4;
    }
    if (imageMetrics && item.id === 'derm_skin_rash_allergy') {
      score += 4;
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = item;
    }
  }

  // Fallback general comprehensive clinical evaluation if no exact keyword cluster hit
  if (!bestMatch) {
    if (imageMetrics) {
      bestMatch = CLINICAL_KNOWLEDGE_BASE.find((x) => x.id === 'derm_skin_rash_allergy');
    } else {
      bestMatch = {
        id: 'general_triage',
        urgency: duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว' ? 'Caution' : 'Routine',
        specialistAdult: 'อายุรแพทย์ทั่วไป / แพทย์เวชศาสตร์ครอบครัว',
        specialistBaby: 'กุมารแพทย์ทั่วไป (General Pediatrician)',
        condition: isBaby
          ? 'กลุ่มอาการไม่สบายเบื้องต้นในเด็กที่ต้องเฝ้าระวังอาการเปลี่ยนแปลง (Pediatric Clinical Observation Syndrome)'
          : 'กลุ่มอาการผิดปกติทางคลินิกเบื้องต้นที่ควรเฝ้าระวังและติดตามอาการ (General Clinical Syndrome)',
        baseConfidence: 82,
        explanation: `จากข้อมูลอาการ "${symptomsText || 'ตามที่ระบุ'}" ร่วมกับระยะเวลา "${duration}" ของคุณ ${activeUser} ระบบประเมินว่าอาจเกิดจากการอักเสบหรือความไม่สมดุลของร่างกายในระยะเริ่มต้น ซึ่งควรติดตามสัญญาณชีพและอาการร่วมอย่างใกล้ชิด`,
        differentials: [
          { condition: 'ภาวะติดเชื้อไวรัสหรือการอักเสบในระยะเริ่มต้น (Early Viral / Inflammatory Syndrome)', probability: 'Medium' },
          { condition: 'ภาวะอ่อนล้าจากการพักผ่อนไม่เพียงพอหรือความเครียดสะสม (Fatigue / Stress Response)', probability: 'Medium' },
          { condition: 'ภาวะภูมิแพ้หรือการระคายเคืองจากสิ่งแวดล้อม', probability: 'Low' }
        ],
        triage: '1. พักผ่อนให้เพียงพอ ดื่มน้ำสะอาดอย่างน้อยวันละ 8-10 แก้ว และรับประทานอาหารที่สุกสะอาดย่อยง่าย 2. วัดอุณหภูมิร่างกายและจดบันทึกความถี่ของอาการเช้า-เย็น 3. หากอาการไม่ดีขึ้นภายใน 48-72 ชั่วโมง หรือมีอาการรุนแรงขึ้น ควรเข้าพบแพทย์เพื่อตรวจร่างกายละเอียด',
        medsAdult: [
          { name: 'Paracetamol 500 mg (กรณีมีอาการปวดหรือมีไข้ร่วมด้วย)', dosage: 'รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง เมื่อมีอาการ', warning: 'หลีกเลี่ยงการใช้ยาปฏิชีวนะหรือยาแก้ปวดกลุ่มรุนแรงเองโดยยังไม่ได้รับการตรวจยืนยัน' }
        ],
        medsBaby: [
          { name: 'การดูแลประคับประคองตามอาการและจิบน้ำ/นมให้เพียงพอ', dosage: 'วัดอุณหภูมิร่างกายทุก 4-6 ชั่วโมง', warning: 'ในเด็กเล็กควรปรึกษากุมารแพทย์หรือเภสัชกรก่อนให้ยาทุกชนิด' }
        ],
        warnings: [
          'มีไข้สูงลอยเกิน 38.5 °C หรือหนาวสั่น',
          'มีอาการหอบเหนื่อย หน้ามืด ซึมลง หรือทานอาหารและน้ำไม่ได้',
          'อาการปวดหรือความผิดปกติทวีความรุนแรงขึ้นอย่างรวดเร็ว'
        ]
      };
    }
  }

  // Adjust urgency & confidence dynamically based on duration & patient
  let urgency = bestMatch.urgency;
  let confidence = bestMatch.baseConfidence;

  if (duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว') {
    if (urgency === 'Routine') urgency = 'Caution';
    confidence = Math.min(95, confidence + 3);
  }
  if (isBaby && urgency === 'Routine' && (text.includes('ไข้สูง') || text.includes('ซึม') || text.includes('หอบ'))) {
    urgency = 'Urgent';
  }
  if (imageMetrics) {
    confidence = Math.min(96, confidence + 4);
  }

  const specialist = isBaby ? bestMatch.specialistBaby : bestMatch.specialistAdult;
  const meds = isBaby ? bestMatch.medsBaby : bestMatch.medsAdult;

  let detailedExplanation = `ผู้ป่วย: คุณ ${activeUser} (${isBaby ? 'กลุ่มกุมารเวช/เด็ก' : 'ผู้ใหญ่'}) | ระยะเวลา: ${duration}${symptomsText ? ` | อาการที่ตรวจพบ: "${symptomsText}"` : ''} — ${bestMatch.explanation}`;
  if (imageMetrics) {
    detailedExplanation += ` [ผลวิเคราะห์ภาพถ่ายทางคลินิกด้วย Computer Vision: ${imageMetrics.visualFinding}]`;
  }

  const durationAdvice =
    duration === 'มากกว่า 1 สัปดาห์' || duration === 'เป็นๆ หายๆ มานานแล้ว'
      ? ' เนื่องจากมีอาการต่อเนื่องมาสักระยะแล้ว แนะนำให้นัดหมายพบแพทย์เฉพาะทางเพื่อตรวจหาสาเหตุเชิงลึกเพิ่มเติม'
      : '';

  const voiceSummary = `สวัสดีครับ หมอคับประเมินอาการของคุณ ${activeUser} ที่เป็นมาในระยะ ${duration} พบว่ามีความเป็นไปได้สูงสุดคือ ${bestMatch.condition} ระดับความเร่งด่วนอยู่ในเกณฑ์ ${
    urgency === 'Critical' ? 'ฉุกเฉินวิกฤต ต้องรีบไปโรงพยาบาลทันที' :
    urgency === 'Urgent' ? 'เร่งด่วน ควรรีบพบแพทย์' :
    urgency === 'Caution' ? 'เฝ้าระวังใกล้ชิด' : 'ดูแลเบื้องต้นและสังเกตอาการได้'
  } ขอให้ปฏิบัติตามแผนการดูแลและสังเกตสัญญาณเตือนนะครับ`;

  return {
    specialist,
    primary_diagnosis: {
      condition: bestMatch.condition,
      confidence,
      explanation: detailedExplanation
    },
    differential_diagnoses: bestMatch.differentials,
    urgency_level: urgency,
    triage_recommendation: bestMatch.triage + durationAdvice,
    medications: meds,
    warning_signs: bestMatch.warnings,
    voice_summary: voiceSummary
  };
}

// Generate Audio Briefing (Gemini TTS -> Server TTS -> Web Speech + Playable WAV Fallback)
async function prepareAudioBriefing(voiceText) {
  // Always provide a valid playable audio URL so the Voice Briefing box appears & works 100%
  state.audioUrl = createMedicalChimeWav();
  state.usingSpeechSynth = true;

  // 1. If user provided a client-side Gemini API key, call Gemini 2.5 Flash TTS directly
  if (state.apiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${state.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `พูดด้วยน้ำเสียงคุณหมอที่เชี่ยวชาญและใจดี: ${voiceText}` }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } }
            }
          })
        }
      );
      if (response.ok) {
        const data = await response.json();
        const pcmBase64 = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (pcmBase64) {
          const pcmData = new Int16Array(Uint8Array.from(atob(pcmBase64), (c) => c.charCodeAt(0)).buffer);
          state.audioUrl = URL.createObjectURL(pcmToWav(pcmData, 24000));
          state.usingSpeechSynth = false;
          return;
        }
      }
    } catch (err) {
      console.warn('Direct TTS fallback to Web Speech');
    }
  }

  // 2. Try Vercel Serverless TTS if hosted on Vercel with env key
  try {
    const res = await fetch('/api/triage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'tts', voiceText })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.pcmBase64) {
        const pcmData = new Int16Array(Uint8Array.from(atob(data.pcmBase64), (c) => c.charCodeAt(0)).buffer);
        state.audioUrl = URL.createObjectURL(pcmToWav(pcmData, 24000));
        state.usingSpeechSynth = false;
        return;
      }
    }
  } catch (e) {
    // Offline or static GitHub Pages host - uses built-in Thai SpeechSynthesis + Chime WAV
  }
}

// Toggle Voice Briefing Playback
function toggleAudioPlayback() {
  const audioEl = document.getElementById('briefingAudio');
  if (!state.result) return;

  if (state.isPlaying) {
    state.isPlaying = false;
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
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

  // Play soft medical intro chime AND speak Thai summary via Web Speech API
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
      utter.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const thaiVoice = voices.find((v) => v.lang && v.lang.toLowerCase().includes('th'));
      if (thaiVoice) utter.voice = thaiVoice;

      utter.onend = () => {
        state.isPlaying = false;
        renderApp();
      };
      utter.onerror = () => {
        state.isPlaying = false;
        renderApp();
      };
      window.speechSynthesis.speak(utter);
    } catch (e) {
      setTimeout(() => {
        state.isPlaying = false;
        renderApp();
      }, 1500);
    }
  } else {
    setTimeout(() => {
      state.isPlaying = false;
      renderApp();
    }, 1500);
  }
}

// Main Diagnostic Execution (3-Tier Hybrid Pipeline)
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
  let usedSource = 'หมอคับ Clinical XAI Engine';

  // Analyze uploaded image pixels first if present
  if (state.image && !state.imageMetrics) {
    state.imageMetrics = await analyzeImagePixels(state.image);
  }

  // TIER 1: Direct Gemini API if user configured an API key
  if (state.apiKey) {
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
    for (const model of models) {
      try {
        const parts = [
          { text: `ผู้ป่วย: ${state.activeUser}. ระยะเวลา: ${state.duration}. อาการ: ${state.symptoms || 'วิเคราะห์จากภาพถ่ายอาการ'}.` }
        ];
        if (state.image && state.image.includes(',')) {
          const mimeMatch = state.image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
          const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
          parts.push({ inlineData: { mimeType, data: state.image.split(',')[1] } });
        }

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${state.apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
              generationConfig: { responseMimeType: 'application/json' }
            })
          }
        );

        if (res.ok) {
          const data = await res.json();
          let jsonString = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          jsonString = jsonString.replace(/```json/g, '').replace(/```/g, '').trim();
          parsedResult = JSON.parse(jsonString);
          usedSource = `Gemini Cloud AI (${model})`;
          break;
        }
      } catch (e) {
        console.warn(`Model ${model} attempt skipped`);
      }
    }
  }

  // TIER 2: Vercel Serverless Endpoint (/api/triage)
  if (!parsedResult) {
    try {
      const srvRes = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'diagnose',
          activeUser: state.activeUser,
          duration: state.duration,
          symptoms: state.symptoms,
          image: state.image,
          systemPrompt: SYSTEM_PROMPT
        })
      });
      if (srvRes.ok) {
        const srvData = await srvRes.json();
        if (srvData.result) {
          parsedResult = srvData.result;
          usedSource = `Vercel Cloud AI (${srvData.model || 'Gemini'})`;
        }
      }
    } catch (e) {
      // Static host or offline - proceed smoothly to Tier 3
    }
  }

  // TIER 3: Built-in Clinical XAI Medical Triage Engine (100% Guaranteed Execution)
  if (!parsedResult) {
    await new Promise((r) => setTimeout(r, 650));
    parsedResult = runLocalClinicalXAI(state.activeUser, state.duration, state.symptoms, state.imageMetrics);
    usedSource = 'หมอคับ Clinical XAI Engine';
  }

  state.result = parsedResult;
  state.engineSource = usedSource;

  await prepareAudioBriefing(parsedResult.voice_summary);

  // Save to patient history
  saveHistoryItem({
    id: Date.now(),
    timestamp: new Date().toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }),
    user: state.activeUser,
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
        labelTh: 'Critical • ฉุกเฉินวิกฤต (พบแพทย์ทันที)'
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

// Render Application UI
function renderApp() {
  // User Switcher Buttons
  const btnJJ = document.getElementById('userBtnJJ');
  const btnBaby = document.getElementById('userBtnBaby');
  if (btnJJ && btnBaby) {
    const activeCls = 'px-5 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 bg-white/10 text-cyan-400 shadow-md';
    const inactiveCls = 'px-5 py-1.5 rounded-lg text-xs font-bold transition-all duration-300 text-slate-500 hover:text-slate-300';
    btnJJ.className = state.activeUser === 'JJ' ? activeCls : inactiveCls;
    btnBaby.className = state.activeUser === 'Baby' ? activeCls : inactiveCls;
  }

  // Engine Status Pill
  const engineBadge = document.getElementById('engineStatusText');
  if (engineBadge) {
    engineBadge.textContent = state.apiKey ? 'Gemini Cloud + XAI' : 'Clinical XAI Ready';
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
    const chips = QUICK_SYMPTOMS_MAP[state.activeUser] || QUICK_SYMPTOMS_MAP.JJ;
    quickChipsEl.innerHTML = chips.map((chip) =>
      `<button type="button" data-chip="${escapeHtml(chip)}" class="quick-chip text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-cyan-500/15 text-slate-400 hover:text-cyan-300 border border-white/5 hover:border-cyan-500/30 transition-all">+ ${escapeHtml(chip)}</button>`
    ).join('');
  }

  // Textarea Placeholder & Value
  const textarea = document.getElementById('symptomsInput');
  if (textarea) {
    textarea.placeholder = `ระบุอาการของคุณ ${state.activeUser} ที่นี่...`;
    if (textarea.value !== state.symptoms) {
      textarea.value = state.symptoms;
    }
  }

  // Image Preview Box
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

  // Run Diagnostics Button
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

  // Patient History List
  const historyContainer = document.getElementById('historyListContainer');
  if (historyContainer) {
    const userHistory = state.history.filter((h) => h.user === state.activeUser);
    if (userHistory.length === 0) {
      historyContainer.innerHTML = `<p class="text-[11px] text-slate-500 italic">ยังไม่มีประวัติการตรวจของคุณ ${escapeHtml(state.activeUser)}</p>`;
    } else {
      historyContainer.innerHTML = userHistory.slice(0, 4).map((item) => {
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

  // Error Banner
  const errorBox = document.getElementById('errorBanner');
  if (errorBox) {
    if (state.error) {
      errorBox.classList.remove('hidden');
      errorBox.innerHTML = `<i data-lucide="file-warning" class="w-5 h-5 shrink-0"></i> <span>${escapeHtml(state.error)}</span>`;
    } else {
      errorBox.classList.add('hidden');
    }
  }

  // Right Panel: Result or Empty State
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

      const medsHtml = (r.medications && r.medications.length > 0) ? `
        <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-6 shadow-xl">
          <h3 class="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-4 flex items-center gap-2">
            <i data-lucide="pill" class="w-4 h-4"></i> Pharmacological Guidance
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
            <i data-lucide="alert-triangle" class="w-4 h-4"></i> Red Flags (Seek ER)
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
        <div class="mt-4 flex items-center justify-between gap-3 bg-cyan-500/10 border border-cyan-500/20 p-3.5 rounded-xl">
          <div class="flex items-center gap-3 min-w-0">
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
        </div>
      ` : '';

      rightPanel.innerHTML = `
        <div class="space-y-6 transition-all duration-500">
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
              <!-- Primary Diagnosis -->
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

              <!-- Differential Diagnosis -->
              <div class="bg-[#0D1527] border border-white/5 rounded-[24px] p-6 shadow-xl">
                <h3 class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                  <i data-lucide="activity" class="w-4 h-4 text-cyan-400"></i> Differential Diagnoses
                </h3>
                <div class="space-y-3">
                  ${diffsHtml}
                </div>
              </div>
            </div>

            <!-- Column 2: Action Plan -->
            <div class="space-y-6">
              <!-- Triage / Next Steps -->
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
            กรุณาเลือกผู้ป่วย (<span class="text-cyan-400 font-bold">${escapeHtml(state.activeUser)}</span>) ระบุระยะเวลาและรายละเอียดอาการ หรือแนบรูปภาพด้านซ้าย แล้วกด <span class="text-white font-bold">Run Diagnostics</span> เพื่อเริ่มการวิเคราะห์เชิงลึกโดยหมอคับ (AI Doctor OS)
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
  if (toggleAudioBtn) {
    toggleAudioBtn.onclick = toggleAudioPlayback;
  }

  document.querySelectorAll('.history-item-btn').forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.getAttribute('data-history-id'));
      const found = state.history.find((h) => h.id === id);
      if (found) {
        state.duration = found.duration;
        state.symptoms = found.symptoms === 'วิเคราะห์จากรูปภาพอาการ' ? '' : found.symptoms;
        state.result = found.result;
        state.engineSource = found.engineSource || 'หมอคับ Clinical XAI Engine';
        prepareAudioBriefing(found.result?.voice_summary || '').then(() => renderApp());
      }
    };
  });
}

// Initialize Static Controls
window.addEventListener('DOMContentLoaded', () => {
  loadSavedState();

  const btnJJ = document.getElementById('userBtnJJ');
  const btnBaby = document.getElementById('userBtnBaby');
  if (btnJJ) {
    btnJJ.onclick = () => {
      state.activeUser = 'JJ';
      try { localStorage.setItem('morkrub_active_user', 'JJ'); } catch (e) {}
      renderApp();
    };
  }
  if (btnBaby) {
    btnBaby.onclick = () => {
      state.activeUser = 'Baby';
      try { localStorage.setItem('morkrub_active_user', 'Baby'); } catch (e) {}
      renderApp();
    };
  }

  const textarea = document.getElementById('symptomsInput');
  if (textarea) {
    textarea.addEventListener('input', (e) => {
      state.symptoms = e.target.value;
      const runBtn = document.getElementById('runDiagnosticsBtn');
      if (runBtn) {
        runBtn.disabled = state.loading || (!state.symptoms.trim() && !state.image);
      }
    });
  }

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
  if (runBtn) {
    runBtn.onclick = analyzeSymptoms;
  }

  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  if (clearHistoryBtn) {
    clearHistoryBtn.onclick = () => {
      state.history = state.history.filter((h) => h.user !== state.activeUser);
      try { localStorage.setItem('morkrub_triage_history', JSON.stringify(state.history)); } catch (e) {}
      renderApp();
    };
  }

  // Settings Modal Controls
  const openSettingsBtn = document.getElementById('openSettingsBtn');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
  const clearApiKeyBtn = document.getElementById('clearApiKeyBtn');
  const settingsModal = document.getElementById('settingsModal');
  const apiKeyInput = document.getElementById('apiKeyInput');

  if (openSettingsBtn && settingsModal) {
    openSettingsBtn.onclick = () => {
      if (apiKeyInput) apiKeyInput.value = state.apiKey;
      settingsModal.classList.remove('hidden');
      settingsModal.classList.add('flex');
    };
  }
  if (closeSettingsBtn && settingsModal) {
    closeSettingsBtn.onclick = () => {
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
    };
  }
  if (saveApiKeyBtn && settingsModal) {
    saveApiKeyBtn.onclick = () => {
      state.apiKey = (apiKeyInput?.value || '').trim();
      try {
        if (state.apiKey) localStorage.setItem('morkrub_gemini_api_key', state.apiKey);
        else localStorage.removeItem('morkrub_gemini_api_key');
      } catch (e) {}
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
      renderApp();
    };
  }
  if (clearApiKeyBtn) {
    clearApiKeyBtn.onclick = () => {
      state.apiKey = '';
      if (apiKeyInput) apiKeyInput.value = '';
      try { localStorage.removeItem('morkrub_gemini_api_key'); } catch (e) {}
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

  // Register Service Worker for PWA
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }

  renderApp();
});
