module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY || req.body?.apiKey || '';
  if (!apiKey) {
    return res.status(200).json({ fallback: true, reason: 'NO_SERVER_API_KEY' });
  }

  try {
    const { mode, activeUser, duration, symptoms, image, systemPrompt, voiceText } = req.body;

    if (mode === 'tts') {
      const ttsRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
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
      if (!ttsRes.ok) {
        return res.status(200).json({ fallback: true });
      }
      const ttsData = await ttsRes.json();
      const pcmBase64 = ttsData.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
      return res.status(200).json({ pcmBase64 });
    }

    const parts = [
      { text: `ผู้ป่วย: ${activeUser}. ระยะเวลา: ${duration}. อาการ: ${symptoms || 'วิเคราะห์จากภาพถ่ายอาการ'}.` }
    ];
    if (image && image.includes(',')) {
      const mimeMatch = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
      parts.push({ inlineData: { mimeType, data: image.split(',')[1] } });
    }

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
    let lastErr = null;

    for (const model of models) {
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig: { responseMimeType: 'application/json' }
          })
        }
      );

      if (apiRes.ok) {
        const data = await apiRes.json();
        let jsonString = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        jsonString = jsonString.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(jsonString);
        return res.status(200).json({ result: parsed, model });
      } else {
        lastErr = await apiRes.text();
      }
    }

    return res.status(200).json({ fallback: true, reason: lastErr });
  } catch (error) {
    return res.status(200).json({ fallback: true, reason: error.message });
  }
}
