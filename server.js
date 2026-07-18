const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = 3000;

// ============================================================
// НАСТРОЙКИ TELEGRAM (ЗАМЕНИТЕ НА СВОИ!)
// ============================================================
const TELEGRAM_CONFIG = {
    botToken: '8629648785:AAFYLcPBm2QrSJgtG8L0gbgKC4pnnmy7cts', // ← ЗАМЕНИТЕ НА РЕАЛЬНЫЙ ТОКЕН
    chatId: '5628359952' // ← ЗАМЕНИТЕ НА РЕАЛЬНЫЙ CHAT ID
};

console.log('========================================');
console.log('🤖 IDshop - Сервер запускается...');
console.log('========================================');
console.log('📌 Токен Telegram:', TELEGRAM_CONFIG.botToken);
console.log('📌 Chat ID:', TELEGRAM_CONFIG.chatId);

// ============================================================
// ФУНКЦИЯ ДЛЯ ЭКРАНИРОВАНИЯ СПЕЦИАЛЬНЫХ СИМВОЛОВ
// ============================================================
function escapeMarkdown(text) {
    if (!text) return '';
    // Экранируем специальные символы для Markdown
    const specialChars = ['_', '*', '[', ']', '(', ')', '~', '`', '>', '#', '+', '-', '=', '|', '{', '}', '.', '!'];
    let escaped = text;
    specialChars.forEach(char => {
        escaped = escaped.replace(new RegExp('\\' + char, 'g'), '\\' + char);
    });
    return escaped;
}

// ============================================================
// ФУНКЦИЯ ОТПРАВКИ В TELEGRAM
// ============================================================
async function sendTelegramNotification(orderData) {
    console.log('📤 Начинаем отправку в Telegram...');
    
    try {
        const { orderId, amount, items, customer } = orderData;
        
        // Проверяем токен
        if (TELEGRAM_CONFIG.botToken === '1234567890:ABCdefGHIjklMNOpqrsTUVwxyz') {
            console.log('❌ Используется ТЕСТОВЫЙ токен! Замените на реальный!');
            return { ok: false, description: 'Тестовый токен' };
        }
        
        if (TELEGRAM_CONFIG.chatId === '987654321') {
            console.log('❌ Используется ТЕСТОВЫЙ chatId! Замените на реальный!');
            return { ok: false, description: 'Тестовый chatId' };
        }
        
        // Формируем сообщение БЕЗ Markdown (простой текст)
        let message = '🛍️ НОВЫЙ ЗАКАЗ!\n\n';
        message += `📦 Заказ #${orderId}\n`;
        message += `💰 Сумма: ${amount.toLocaleString()} ₽\n\n`;
        message += '📋 Товары:\n';
        
        items.forEach((item, index) => {
            // Экранируем название товара
            const itemName = escapeMarkdown(item.name);
            message += `${index + 1}. ${item.icon || '📱'} ${itemName} × ${item.qty} = ${(item.price * item.qty).toLocaleString()} ₽\n`;
        });
        
        if (customer) {
            const customerName = escapeMarkdown(customer.name || 'Не указан');
            const customerPhone = escapeMarkdown(customer.phone || 'Не указан');
            message += `\n👤 Клиент: ${customerName}\n`;
            message += `📞 Телефон: ${customerPhone}\n`;
            if (customer.telegram) {
                const customerTelegram = escapeMarkdown(customer.telegram);
                message += `✈️ Telegram: ${customerTelegram}\n`;
            }
        }
        
        message += `\n⏰ Время: ${new Date().toLocaleString('ru-RU')}`;
        
        console.log('📝 Сообщение для отправки:');
        console.log(message);
        
        const url = `https://api.telegram.org/bot${TELEGRAM_CONFIG.botToken}/sendMessage`;
        console.log('🔗 URL запроса:', url.substring(0, 60) + '...');
        
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: TELEGRAM_CONFIG.chatId,
                text: message,
                // ОТКЛЮЧАЕМ Markdown, чтобы избежать ошибок
                // parse_mode: 'Markdown',
                disable_web_page_preview: true
            })
        });
        
        const data = await response.json();
        console.log('📥 Ответ от Telegram:', JSON.stringify(data, null, 2));
        
        if (data.ok) {
            console.log('✅ Сообщение отправлено в Telegram!');
        } else {
            console.error('❌ Ошибка Telegram API:', data.description);
            console.log('💡 Возможные причины:');
            console.log('  1. Неправильный токен бота');
            console.log('  2. Неправильный chatId');
            console.log('  3. Вы не написали боту первым (напишите /start)');
            console.log('  4. Бот заблокирован или удален');
        }
        
        return data;
        
    } catch (error) {
        console.error('❌ Критическая ошибка:', error.message);
        console.error('Stack:', error.stack);
        return { ok: false, description: error.message };
    }
}

// ============================================================
// НАСТРОЙКИ EXPRESS
// ============================================================
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// ============================================================
// ТЕСТОВЫЙ МАРШРУТ
// ============================================================
app.get('/api/test-telegram', async (req, res) => {
    console.log('📨 Тестовый запрос к Telegram');
    
    try {
        const result = await sendTelegramNotification({
            orderId: 'TEST-00000001',
            amount: 1000,
            items: [{ name: 'Тестовый товар', qty: 1, price: 1000, icon: '🧪' }],
            customer: { 
                name: 'Тестовый клиент', 
                phone: '+7 999 999-99-99',
                telegram: '@test_user' 
            }
        });
        
        res.json({
            success: result.ok || false,
            message: result.ok ? '✅ Уведомление отправлено!' : '❌ Ошибка: ' + (result.description || 'Неизвестная ошибка'),
            details: result,
            config: {
                token: TELEGRAM_CONFIG.botToken.substring(0, 10) + '...',
                chatId: TELEGRAM_CONFIG.chatId
            }
        });
    } catch (error) {
        console.error('❌ Ошибка теста:', error.message);
        res.json({
            success: false,
            message: '❌ Ошибка: ' + error.message,
            details: { error: error.message }
        });
    }
});

// ============================================================
// МАРШРУТ ДЛЯ СОЗДАНИЯ ЗАКАЗА
// ============================================================
app.post('/api/create-payment', async (req, res) => {
    console.log('📨 Получен запрос на создание заказа');
    console.log('📦 Данные:', JSON.stringify(req.body, null, 2));
    
    try {
        const { amount, items, customer } = req.body;
        const orderId = `ORDER-${Date.now().toString().slice(-8)}`;
        
        console.log(`📦 Заказ #${orderId} на сумму ${amount} ₽`);
        console.log('👤 Клиент:', customer?.name || 'Не указан', customer?.phone || '');
        console.log('✈️ Telegram:', customer?.telegram || 'Не указан');
        console.log('📋 Товары:', items.map(i => `${i.name} x${i.qty}`).join(', '));
        
        // Отправляем в Telegram
        const result = await sendTelegramNotification({
            orderId: orderId,
            amount: amount,
            items: items,
            customer: customer || null
        });
        
        console.log('📊 Результат отправки в Telegram:', result.ok ? '✅ Успешно' : '❌ Ошибка');
        
        res.json({
            success: true,
            paymentId: `test_${orderId}`,
            confirmationUrl: 'http://localhost:3000/success.html',
            orderId: orderId,
            telegramStatus: result.ok || false,
            telegramDetails: result
        });
        
    } catch (error) {
        console.error('❌ Ошибка обработки заказа:', error.message);
        res.status(500).json({
            success: false,
            error: 'Ошибка сервера: ' + error.message
        });
    }
});

// ============================================================
// СТРАНИЦА УСПЕХА
// ============================================================
app.get('/success.html', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Заказ оформлен!</title>
            <style>
                body { font-family: Arial; text-align: center; padding: 50px; background: #f8f8f6; }
                .success { background: #d4edda; padding: 40px; border-radius: 20px; max-width: 500px; margin: auto; }
                h1 { color: #155724; }
                a { color: #b15f2c; text-decoration: none; font-weight: bold; }
                .note { margin-top: 20px; padding: 15px; background: #fff3cd; border-radius: 10px; color: #856404; }
                .manager { font-weight: bold; color: #b15f2c; }
            </style>
        </head>
        <body>
            <div class="success">
                <h1>✅ Заказ успешно оформлен!</h1>
                <p>Спасибо за покупку в IDshop!</p>
                <p class="order-id">Номер заказа: #${Date.now().toString().slice(-8)}</p>
                <br>
                <div class="note">
                    📩 Вам напишет менеджер в Telegram:<br>
                    <span class="manager">@BiFrOl123</span>
                </div>
                <br>
                <a href="/">Вернуться в магазин</a>
            </div>
        </body>
        </html>
    `);
});

// ============================================================
// ЗАПУСК СЕРВЕРА
// ============================================================
app.listen(PORT, async () => {
    console.log('========================================');
    console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
    console.log('📦 IDshop готов к работе!');
    console.log('========================================');
    console.log('📌 Для проверки Telegram откройте:');
    console.log(`   http://localhost:${PORT}/api/test-telegram`);
    console.log('========================================');
});