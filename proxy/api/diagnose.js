// Прокси к GigaChat API: браузер не доверяет сертификату Сбера и не может получить токен сам.
// Ключ пользователя приходит в запросе и нигде не хранится.
const https = require('https');
const crypto = require('crypto');

const RU_CA = `-----BEGIN CERTIFICATE-----
MIIFwjCCA6qgAwIBAgICEAAwDQYJKoZIhvcNAQELBQAwcDELMAkGA1UEBhMCUlUx
PzA9BgNVBAoMNlRoZSBNaW5pc3RyeSBvZiBEaWdpdGFsIERldmVsb3BtZW50IGFu
ZCBDb21tdW5pY2F0aW9uczEgMB4GA1UEAwwXUnVzc2lhbiBUcnVzdGVkIFJvb3Qg
Q0EwHhcNMjIwMzAxMjEwNDE1WhcNMzIwMjI3MjEwNDE1WjBwMQswCQYDVQQGEwJS
VTE/MD0GA1UECgw2VGhlIE1pbmlzdHJ5IG9mIERpZ2l0YWwgRGV2ZWxvcG1lbnQg
YW5kIENvbW11bmljYXRpb25zMSAwHgYDVQQDDBdSdXNzaWFuIFRydXN0ZWQgUm9v
dCBDQTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAMfFOZ8pUAL3+r2n
qqE0Zp52selXsKGFYoG0GM5bwz1bSFtCt+AZQMhkWQheI3poZAToYJu69pHLKS6Q
XBiwBC1cvzYmUYKMYZC7jE5YhEU2bSL0mX7NaMxMDmH2/NwuOVRj8OImVa5s1F4U
zn4Kv3PFlDBjjSjXKVY9kmjUBsXQrIHeaqmUIsPIlNWUnimXS0I0abExqkbdrXbX
YwCOXhOO2pDUx3ckmJlCMUGacUTnylyQW2VsJIyIGA8V0xzdaeUXg0VZ6ZmNUr5Y
Ber/EAOLPb8NYpsAhJe2mXjMB/J9HNsoFMBFJ0lLOT/+dQvjbdRZoOT8eqJpWnVD
U+QL/qEZnz57N88OWM3rabJkRNdU/Z7x5SFIM9FrqtN8xewsiBWBI0K6XFuOBOTD
4V08o4TzJ8+Ccq5XlCUW2L48pZNCYuBDfBh7FxkB7qDgGDiaftEkZZfApRg2E+M9
G8wkNKTPLDc4wH0FDTijhgxR3Y4PiS1HL2Zhw7bD3CbslmEGgfnnZojNkJtcLeBH
BLa52/dSwNU4WWLubaYSiAmA9IUMX1/RpfpxOxd4Ykmhz97oFbUaDJFipIggx5sX
ePAlkTdWnv+RWBxlJwMQ25oEHmRguNYf4Zr/Rxr9cS93Y+mdXIZaBEE0KS2iLRqa
OiWBki9IMQU4phqPOBAaG7A+eP8PAgMBAAGjZjBkMB0GA1UdDgQWBBTh0YHlzlpf
BKrS6badZrHF+qwshzAfBgNVHSMEGDAWgBTh0YHlzlpfBKrS6badZrHF+qwshzAS
BgNVHRMBAf8ECDAGAQH/AgEEMA4GA1UdDwEB/wQEAwIBhjANBgkqhkiG9w0BAQsF
AAOCAgEAALIY1wkilt/urfEVM5vKzr6utOeDWCUczmWX/RX4ljpRdgF+5fAIS4vH
tmXkqpSCOVeWUrJV9QvZn6L227ZwuE15cWi8DCDal3Ue90WgAJJZMfTshN4OI8cq
W9E4EG9wglbEtMnObHlms8F3CHmrw3k6KmUkWGoa+/ENmcVl68u/cMRl1JbW2bM+
/3A+SAg2c6iPDlehczKx2oa95QW0SkPPWGuNA/CE8CpyANIhu9XFrj3RQ3EqeRcS
AQQod1RNuHpfETLU/A2gMmvn/w/sx7TB3W5BPs6rprOA37tutPq9u6FTZOcG1Oqj
C/B7yTqgI7rbyvox7DEXoX7rIiEqyNNUguTk/u3SZ4VXE2kmxdmSh3TQvybfbnXV
4JbCZVaqiZraqc7oZMnRoWrXRG3ztbnbes/9qhRGI7PqXqeKJBztxRTEVj8ONs1d
WN5szTwaPIvhkhO3CO5ErU2rVdUr89wKpNXbBODFKRtgxUT70YpmJ46VVaqdAhOZ
D9EUUn4YaeLaS8AjSF/h7UkjOibNc4qVDiPP+rkehFWM66PVnP1Msh93tc+taIfC
EYVMxjh8zNbFuoc7fzvvrFILLe7ifvEIUqSVIC/AzplM/Jxw7buXFeGP1qVCBEHq
391d/9RAfaZ12zkwFsl+IKwE/OZxW8AHa9i1p4GO0YSNuczzEm4=
-----END CERTIFICATE-----`;
const agent = new https.Agent({ca: [RU_CA, ...require('tls').rootCertificates]});

function req(url, {method = 'POST', headers = {}, body} = {}) {
  return new Promise((resolve, reject) => {
    const r = https.request(url, {method, headers, agent, timeout: 110000}, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null; try { json = JSON.parse(text); } catch {}
        resolve({status: res.statusCode, json, text});
      });
    });
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

async function token(key) {
  const r = await req('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
    headers: {'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', RqUID: crypto.randomUUID(), Authorization: 'Basic ' + key},
    body: 'scope=GIGACHAT_API_PERS'
  });
  if (r.status !== 200 || !r.json?.access_token) {
    const e = new Error('Ключ GigaChat не подходит (' + r.status + ')'); e.code = 401; throw e;
  }
  return r.json.access_token;
}

async function upload(tok, dataUrl, i) {
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(dataUrl || '');
  if (!m) throw new Error('Неверный формат фото');
  const boundary = '----remont' + crypto.randomBytes(8).toString('hex');
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="purpose"\r\n\r\ngeneral\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="photo${i}.jpg"\r\nContent-Type: ${m[1]}\r\n\r\n`;
  const body = Buffer.concat([Buffer.from(head), Buffer.from(m[2], 'base64'), Buffer.from(`\r\n--${boundary}--\r\n`)]);
  const r = await req('https://api.giga.chat/v1/files', {headers: {Authorization: 'Bearer ' + tok, 'Content-Type': 'multipart/form-data; boundary=' + boundary, 'Content-Length': body.length}, body});
  if (!r.json?.id) throw new Error('Не удалось загрузить фото (' + r.status + '): ' + r.text.slice(0, 200));
  return r.json.id;
}

module.exports = async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (request.method !== 'POST') return response.status(405).json({error: 'POST only'});
  try {
    const {key, check, model = 'GigaChat-2-Max', system, text, images = []} = request.body || {};
    if (!key) return response.status(400).json({error: 'Нет ключа GigaChat'});
    const tok = await token(key.trim());
    if (check) return response.json({ok: true});
    const ids = [];
    for (let i = 0; i < Math.min(images.length, 4); i++) ids.push(await upload(tok, images[i], i + 1));
    const messages = [{role: 'system', content: system || ''}];
    ids.slice(0, -1).forEach((id, i) => messages.push({role: 'user', content: `Фото ${i + 1}`, attachments: [id]}, {role: 'assistant', content: `Фото ${i + 1} получил.`}));
    messages.push({role: 'user', content: text || 'Посмотри фото', ...(ids.length ? {attachments: [ids[ids.length - 1]]} : {})});
    const r = await req('https://api.giga.chat/v1/chat/completions', {
      headers: {Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({model, messages, temperature: 0.3, max_tokens: 3000})
    });
    const out = r.json?.choices?.[0]?.message?.content;
    if (r.status !== 200 || !out) return response.status(502).json({error: 'GigaChat ответил ошибкой (' + r.status + '): ' + (r.json?.message || r.text).slice(0, 300)});
    response.json({text: out, model: r.json.model || model});
  } catch (e) {
    response.status(e.code === 401 ? 401 : 500).json({error: e.message});
  }
};
