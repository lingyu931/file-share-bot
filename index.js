const { Telegraf } = require('telegraf');
const { v4: uuidv4 } = require('uuid');

// 从环境变量获取 Bot Token（后续部署时会用到）
const bot = new Telegraf(process.env.BOT_TOKEN);

// 简单的内存存储 (Map)
// key: 唯一令牌, value: { fileId, fileType, chatId }
const fileStorage = new Map();

// 处理 /start 命令（不带参数时）
bot.start((ctx) => {
    // 如果用户只是单独发 /start，没有参数
    if (!ctx.startPayload) {
        return ctx.reply('欢迎！请直接发送文件给我，我会为你生成一个分享链接。');
    }

    // 如果有 startPayload，说明用户是通过链接进来的
    const token = ctx.startPayload;
    const fileInfo = fileStorage.get(token);

    if (!fileInfo) {
        return ctx.reply('链接无效或已过期。');
    }

    // 根据文件类型重新发送文件
    try {
        switch (fileInfo.fileType) {
            case 'document':
                ctx.replyWithDocument(fileInfo.fileId);
                break;
            case 'photo':
                ctx.replyWithPhoto(fileInfo.fileId);
                break;
            case 'video':
                ctx.replyWithVideo(fileInfo.fileId);
                break;
            case 'audio':
                ctx.replyWithAudio(fileInfo.fileId);
                break;
            case 'voice':
                ctx.replyWithVoice(fileInfo.fileId);
                break;
            default:
                ctx.reply('不支持的文件类型。');
        }
        // 可选：发送后删除令牌，使其变为一次性（根据需要决定是否保留）
        // fileStorage.delete(token);
    } catch (error) {
        console.error('发送文件出错:', error);
        ctx.reply('文件获取失败，可能已过期。');
    }
});

// 监听用户发送的文件
bot.on(['document', 'photo', 'video', 'audio', 'voice'], async (ctx) => {
    try {
        let fileId, fileType;

        // 判断文件类型并获取 file_id
        if (ctx.message.document) {
            fileId = ctx.message.document.file_id;
            fileType = 'document';
        } else if (ctx.message.photo) {
            // 照片可能有多张尺寸，取最大的那张（最后一张）
            const photos = ctx.message.photo;
            fileId = photos[photos.length - 1].file_id;
            fileType = 'photo';
        } else if (ctx.message.video) {
            fileId = ctx.message.video.file_id;
            fileType = 'video';
        } else if (ctx.message.audio) {
            fileId = ctx.message.audio.file_id;
            fileType = 'audio';
        } else if (ctx.message.voice) {
            fileId = ctx.message.voice.file_id;
            fileType = 'voice';
        } else {
            return ctx.reply('无法识别的文件类型。');
        }

        // 生成唯一令牌
        const token = uuidv4();

        // 存储文件信息
        fileStorage.set(token, {
            fileId: fileId,
            fileType: fileType,
            chatId: ctx.chat.id
        });

        // 获取机器人的用户名
        const botUsername = ctx.botInfo.username;

        // 生成链接
        const link = `https://t.me/${botUsername}?start=${token}`;

        // 回复用户
        await ctx.reply(`✅ 文件已保存！点击以下链接重新获取：\n${link}`, {
            disable_web_page_preview: true
        });

    } catch (error) {
        console.error('处理文件时出错:', error);
        await ctx.reply('处理失败，请稍后重试。');
    }
});

// 启动机器人
bot.launch();
console.log('机器人已启动，等待文件...');

// 优雅关闭
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));