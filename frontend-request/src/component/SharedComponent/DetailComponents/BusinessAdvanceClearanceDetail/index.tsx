import { useEffect, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const DetailItem = ({ label, value }: { label: string; value: ReactNode }) => (
    <div className="grid min-w-0 items-start gap-1 rounded-md px-3 py-2 text-sm hover:bg-muted/50 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
        <span className="font-medium text-muted-foreground">{label}:</span>
        <span className="wrap-break-word text-foreground">{value}</span>
    </div>
);

export default function BusinessAdvanceClearanceDetail() {
    const requestDetail = useSelector((state: any) => state.requestDetail.requestDetailvalue);
    const businessAdvanceClearanceRequest = requestDetail?.businessAdvanceClearanceRequest;

    // Luôn khai báo hook ở đầu component
    const {
        bank_account_number = '',
        beneficiary_name = '',
        bank_name = '',
        vouchers = [],
        spendings = [],
        unspent_amount = null,
    } = businessAdvanceClearanceRequest || {};

    const [remainAmount, setRemainAmount] = useState(0);

    useEffect(() => {
        const unspent = parseFloat(unspent_amount) || 0;
        const totalVoucher = Array.isArray(vouchers)
            ? vouchers.reduce((sum: number, v: any) => sum + (parseFloat(v.amount) || 0), 0)
            : 0;
        const totalSpending = Array.isArray(spendings)
            ? spendings.reduce((sum: number, s: any) => sum + (parseFloat(s.amount) || 0), 0)
            : 0;
        setRemainAmount(unspent + totalVoucher - totalSpending);
    }, [unspent_amount, vouchers, spendings]);

    if (!businessAdvanceClearanceRequest) {
        return <p className="py-2 text-sm text-muted-foreground">Không có thông tin quyết toán tạm ứng</p>;
    }

    return (
        <div className="space-y-4 py-3">
            <h4 className="px-3 text-sm font-bold tracking-tight text-foreground">THÔNG TIN QUYẾT TOÁN TẠM ỨNG</h4>
            <DetailItem
                label="Số tiền ứng kỳ trước chưa chi hết"
                value={
                    <span className="font-medium tabular-nums">
                        {unspent_amount !== null && unspent_amount !== undefined
                            ? Number(unspent_amount).toLocaleString()
                            : '---'}
                    </span>
                }
            />

            <div className="space-y-2">
                <h5 className="px-3 text-sm font-semibold text-foreground">Số lượng tạm ứng kỳ này</h5>
                {!vouchers || vouchers.length === 0 ? (
                    <p className="px-3 text-xs text-muted-foreground"></p>
                ) : (
                    <Card className="gap-0 overflow-hidden py-0 shadow-xs">
                        <Table>
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead className="text-xs font-semibold">Số phiếu</TableHead>
                                    <TableHead className="text-xs font-semibold">Ngày chứng từ</TableHead>
                                    <TableHead className="text-right text-xs font-semibold">Số tiền</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {vouchers.map((item: any, index: number) => (
                                    <TableRow key={item.id ?? index}>
                                        <TableCell className="text-xs font-medium">
                                            {item.voucher_number || '---'}
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {item.voucher_date
                                                ? new Date(item.voucher_date).toLocaleDateString('vi-VN')
                                                : '---'}
                                        </TableCell>
                                        <TableCell className="text-right text-xs font-medium tabular-nums">
                                            {item.amount ? Number(item.amount).toLocaleString() : '---'}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Card>
                )}
            </div>

            {/* Hiển thị số tiền còn lại từ state */}
            <div className="space-y-2">
                <h5 className="px-3 text-sm font-semibold text-foreground">Số tiền đã chi tiêu</h5>
                {!spendings || spendings.length === 0 ? (
                    <p className="px-3 text-xs text-muted-foreground">Không có chi tiêu</p>
                ) : (
                    <Card className="gap-0 overflow-hidden py-0 shadow-xs">
                        <Table>
                            <TableHeader className="bg-muted/50">
                                <TableRow>
                                    <TableHead className="text-xs font-semibold">Số chứng từ</TableHead>
                                    <TableHead className="text-xs font-semibold">Ngày chi</TableHead>
                                    <TableHead className="text-right text-xs font-semibold">Số tiền</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {spendings.map((item: any, index: number) => (
                                    <TableRow key={item.id ?? index}>
                                        <TableCell className="text-xs font-medium">
                                            {item.document_number || '---'}
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {item.spending_date
                                                ? new Date(item.spending_date).toLocaleDateString('vi-VN')
                                                : '---'}
                                        </TableCell>
                                        <TableCell className="text-right text-xs font-medium tabular-nums">
                                            {item.amount ? Number(item.amount).toLocaleString() : '---'}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Card>
                )}
            </div>

            <DetailItem
                label="Số tiền còn lại"
                value={
                    <Badge
                        variant="secondary"
                        className={
                            remainAmount < 0
                                ? 'bg-danger-soft font-semibold tabular-nums text-destructive'
                                : 'bg-success-soft font-semibold tabular-nums text-success'
                        }
                    >
                        {Number(remainAmount).toLocaleString() + ' đ'}
                    </Badge>
                }
            />

            {remainAmount < 0 && (
                <Card className="gap-0 py-1 shadow-xs">
                    <CardContent className="divide-y divide-border px-1">
                        <DetailItem
                            label="Số tài khoản"
                            value={<span className="font-mono tabular-nums">{bank_account_number || '---'}</span>}
                        />
                        <DetailItem label="Chủ tài khoản" value={beneficiary_name || '---'} />
                        <DetailItem label="Ngân hàng" value={bank_name || '---'} />
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
