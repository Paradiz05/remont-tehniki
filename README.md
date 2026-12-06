# remont-tehniki
Приложение по ремонту бытовой техники: инструкции и ИИ-диагностика по фото.

- Статическое PWA (HTML/CSS/JS без сборщика), публикуется через GitHub Pages.
- Инструкции: `src/*.js` -> `./build.sh` собирает `data/guides.js`. Коды ошибок: `data/codes.js`.
- ИИ: GigaChat (Сбер) через прокси `proxy/` на Vercel (браузер не доверяет сертификату Сбера), либо OpenRouter напрямую.
  Ключ пользователь вводит в настройках, он хранится только в `localStorage`.
- Деплой прокси: `VERCEL_TOKEN=... python3 proxy/deploy.py`.
