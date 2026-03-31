export const CHAT_MEDIA_PREFIX = '__CHAT_MEDIA__';

export const buildChatMediaMessage = ({ type, dataUrl, fileName = '', mimeType = '', text = '' }) =>
    `${CHAT_MEDIA_PREFIX}${JSON.stringify({
        type,
        dataUrl,
        fileName,
        mimeType,
        text
    })}`;

export const parseChatMessage = (content) => {
    if (!String(content || '').startsWith(CHAT_MEDIA_PREFIX)) {
        return {
            kind: 'text',
            text: content || '',
            preview: content || ''
        };
    }

    try {
        const payload = JSON.parse(String(content).slice(CHAT_MEDIA_PREFIX.length));
        const kind = payload?.type === 'audio' ? 'audio' : 'image';
        return {
            kind,
            text: payload?.text || '',
            dataUrl: payload?.dataUrl || '',
            fileName: payload?.fileName || '',
            mimeType: payload?.mimeType || '',
            preview: kind === 'audio' ? '[Voice note]' : '[Image]'
        };
    } catch {
        return {
            kind: 'text',
            text: content || '',
            preview: content || ''
        };
    }
};
