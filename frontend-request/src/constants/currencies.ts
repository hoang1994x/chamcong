export interface CurrencyOption {
    code: string;
    symbol: string;
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
    { code: 'VND', symbol: '₫' },
    { code: 'USD', symbol: '$' },
    { code: 'EUR', symbol: '€' },
    { code: 'JPY', symbol: '¥' },
    { code: 'CNY', symbol: '¥' },
    { code: 'KRW', symbol: '₩' },
    { code: 'SGD', symbol: 'S$' },
    { code: 'THB', symbol: '฿' },
    { code: 'MYR', symbol: 'RM' },
    { code: 'GBP', symbol: '£' },
];
