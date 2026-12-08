import axios from './customize-axios';

async function getBusinessPartners() {
    try {
        const response = await axios.get('/businesspartners');
        if (response.status === 200) {
            const payload = response.data;
            return Array.isArray(payload) ? payload : payload?.result || payload?.data || [];
        } else {
            return [];
        }
    } catch (error) {
        console.warn('Error fetching Business Partners:', error);
        return [];
    }
}

export { getBusinessPartners };
