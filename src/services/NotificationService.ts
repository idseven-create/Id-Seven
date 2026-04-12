export class NotificationService {
  static async sendWhatsApp(to: string, message: string) {
    try {
      const response = await fetch((import.meta.env.VITE_API_URL || '') + '/api/notifications/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, message })
      });
      
      if (!response.ok) {
        const text = await response.text();
        try {
          const json = JSON.parse(text);
          return { success: false, status: 'error', error: json.error || json.message || `HTTP ${response.status}` };
        } catch {
          return { success: false, status: 'error', error: `Erro do servidor (${response.status}): ${text.substring(0, 100)}` };
        }
      }

      return await response.json();
    } catch (error) {
      console.error('Error sending WhatsApp notification:', error);
      return { success: false, status: 'error', error: error instanceof Error ? error.message : String(error) };
    }
  }

  static async sendPush(token: string, title: string, body: string) {
    try {
      const response = await fetch((import.meta.env.VITE_API_URL || '') + '/api/notifications/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, title, body })
      });

      if (!response.ok) {
        const text = await response.text();
        try {
          const json = JSON.parse(text);
          return { success: false, status: 'error', error: json.error || json.message || `HTTP ${response.status}` };
        } catch {
          return { success: false, status: 'error', error: `Erro do servidor (${response.status}): ${text.substring(0, 100)}` };
        }
      }

      return await response.json();
    } catch (error) {
      console.error('Error sending push notification:', error);
      return { success: false, status: 'error', error: error instanceof Error ? error.message : String(error) };
    }
  }
}
