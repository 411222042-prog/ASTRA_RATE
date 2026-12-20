# ASTRA RATE — запуск

## Что внутри
- `server.js` — небольшой Node.js сервер, который получает котировки с двух API.
- `public/index.html` — адаптивный калькулятор для телефона и компьютера.
- Автообновление раз в 60 секунд и кнопка ручного обновления.
- Курс покупки USDT сохраняется локально в браузере.

## Источники
- Fragment third-party read-only price quote: `https://api-stars.duckdns.org/api/v1/prices/quote?product=stars&amount=2500`
- Bybit V5 Spot ticker: `https://api.bybit.com/v5/market/tickers?category=spot&symbol=GRAMUSDT`

Калькулятор не выполняет покупки и не требует seed-фразу, cookies Fragment или API-ключ Bybit.

## Быстрый локальный запуск
Нужен Node.js 18 или новее.

```bash
npm install
npm start
```

Открой `http://localhost:3000`.

## Публикация в интернете (Render)
1. Создай аккаунт на GitHub и новый пустой репозиторий `astra-rate`.
2. Распакуй архив и загрузи в репозиторий все файлы и папку `public`.
3. На Render выбери **New → Web Service** и подключи репозиторий.
4. Укажи:
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
5. Нажми Deploy. Render выдаст постоянную HTTPS-ссылку.
6. Открой ссылку на iPhone и добавь сайт на экран «Домой» через меню Safari → «Поделиться» → «На экран Домой».

## Важные замечания
- Fragment API — сторонний сервис, не официальный API Telegram/Fragment. Его доступность и формат ответа могут измениться.
- Если сервис отдаёт `stale=true`, калькулятор помечает цену как устаревшую.
- Цена GRAM на Bybit берётся из Spot-пары `GRAMUSDT`, не из бессрочного контракта.
- Себестоимость считается так: `(Fragment GRAM total / Stars amount) × Bybit GRAMUSDT × твой USDT/RUB`.
- Итоговая стоимость может отличаться от реальной закупки из-за комиссий, спреда, сетевых сборов и изменения котировок.
