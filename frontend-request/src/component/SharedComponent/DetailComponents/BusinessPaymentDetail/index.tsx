import type { ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { formatCurrencyAmountInput } from '../../../../utils/numberToWords';

const DetailItem = ({ label, value }: { label: string; value: ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 rounded-md px-3 py-2.5 text-sm hover:bg-muted sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
        <span className="font-semibold text-muted-foreground">{label}:</span>
        <span className="wrap-break-word font-medium text-foreground">{value}</span>
    </div>
);

export default function BusinessPaymentDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    // Safe access to payment registration data
    const paymentData = requestDetail?.businessPaymentRegistration;

    // Format functions
    const formatCurrency = (amount: number | string | null | undefined, currency?: string) => {
        if (!amount) return '-';

        const formattedAmount = formatCurrencyAmountInput(amount, currency);

        return `${formattedAmount} ${currency || 'VND'}`;
    };

    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '-';
        try {
            return format(new Date(dateString), 'dd/MM/yyyy');
        } catch {
            return dateString;
        }
    };

    const getPaymentTypeLabel = (type: string | undefined) => {
        switch (type) {
            case 'invoice':
                return 'Có hóa đơn';
            case 'no_invoice':
                return 'Không hóa đơn';
            default:
                return type || '-';
        }
    };

    if (!paymentData) {
        return <p className="py-2 text-sm text-muted-foreground">Không có thông tin thanh toán</p>;
    }

    return (
        <>
            <DetailItem
                label="Loại thanh toán"
                value={
                    paymentData.payment_type === 'invoice' || paymentData.payment_type === 'no_invoice' ? (
                        <Badge
                            variant="secondary"
                            className={
                                paymentData.payment_type === 'invoice'
                                    ? 'bg-info-soft text-info'
                                    : 'bg-secondary text-secondary-foreground'
                            }
                        >
                            {getPaymentTypeLabel(paymentData.payment_type)}
                        </Badge>
                    ) : (
                        getPaymentTypeLabel(paymentData.payment_type)
                    )
                }
            />

            <DetailItem label="Nội dung thanh toán" value={paymentData.payment_content || '-'} />

            <DetailItem label="Người thụ hưởng" value={paymentData.pay_to || '-'} />

            <DetailItem
                label="Số tiền"
                value={
                    <span className="font-semibold tabular-nums">
                        {formatCurrency(paymentData.amount, paymentData.currency)}
                    </span>
                }
            />

            <DetailItem label="Hạn thanh toán" value={formatDate(paymentData.due_date)} />

            <DetailItem label="Tên người thụ hưởng" value={paymentData.beneficiary_name || '-'} />

            <DetailItem
                label="Số tài khoản"
                value={<span className="font-mono tabular-nums">{paymentData.bank_account_number || '-'}</span>}
            />

            <DetailItem label="Ngân hàng" value={paymentData.bank_name || '-'} />
        </>
    );
}
