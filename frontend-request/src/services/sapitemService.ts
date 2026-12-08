import axios from './customize-axios';

async function getSapItems() {
    try {
        const response = await axios.get('/sapitems');
        if (response.status === 200) {
            const payload = response.data;
            return Array.isArray(payload) ? payload : payload?.result || payload?.data || [];
        } else {
            return [];
        }
    } catch (error) {
        console.warn('Error fetching SAP items:', error);
        return [];
    }
}

export { getSapItems };
