import type { ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';

const DetailItem = ({ label, value }: { label: string; value: ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 rounded-md px-3 py-2.5 text-sm hover:bg-muted sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
        <span className="font-semibold text-muted-foreground">{label}:</span>
        <span className="wrap-break-word font-medium text-foreground">{value}</span>
    </div>
);

export default function BusinessAdvanceMoneyDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);

    // Safe access to advance money registration data
    const advanceData = requestDetail?.businessAdvanceMoneyRequest;

    // Format functions
    const formatCurrency = (amount: number | string | null | undefined) => {
        if (!amount) return '-';
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND',
        }).format(Number(amount));
    };

    const formatDate = (dateString: string | null | undefined) => {
        if (!dateString) return '-';
        try {
            return format(new Date(dateString), 'dd/MM/yyyy');
        } catch {
            return dateString;
        }
    };

    const formatBankAccount = (accountNumber: string | null | undefined) => {
        if (!accountNumber) return '-';
        // Add spaces every 4 digits for display
        return accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ');
    };

    if (!advanceData) {
        return <p className="py-2 text-sm text-muted-foreground">Không có thông tin tạm ứng</p>;
    }

    return (
        <>
            <DetailItem label="Lý do tạm ứng" value={advanceData.reason || '-'} />

            <DetailItem label="Bộ phận/Địa chỉ" value={advanceData.address || '-'} />

            <DetailItem
                label="Số tiền tạm ứng"
                value={<span className="font-semibold tabular-nums">{formatCurrency(advanceData.amount)}</span>}
            />

            <DetailItem label="Thời hạn thanh toán" value={formatDate(advanceData.due_date)} />

            {advanceData.bank_name && <DetailItem label="Ngân hàng" value={advanceData.bank_name} />}

            {advanceData.bank_account_number && (
                <DetailItem
                    label="Số tài khoản"
                    value={<span className="font-mono tabular-nums">{formatBankAccount(advanceData.bank_account_number)}</span>}
                />
            )}

            {advanceData.beneficiary_name && <DetailItem label="Chủ tài khoản" value={advanceData.beneficiary_name} />}
        </>
    );
}
