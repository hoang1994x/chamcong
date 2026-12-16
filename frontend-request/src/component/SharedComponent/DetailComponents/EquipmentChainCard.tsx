import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, Link2, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import axios from '../../../services/customize-axios';

const CMMS_STATUS_LABELS: Record<string, { label: string; className: string }> = {
    WAITING_CMMS: { label: 'Chờ App Thiết bị tiếp nhận', className: 'bg-slate-100 text-slate-700' },
    RECEIVED: { label: 'CMMS đã tiếp nhận PR', className: 'bg-sky-100 text-sky-800' },
    ORDERING: { label: 'Đang đặt hàng (PO)', className: 'bg-indigo-100 text-indigo-800' },
    DELIVERED: { label: 'Đã giao hàng tại xưởng', className: 'bg-amber-100 text-amber-800' },
    HANDED_OVER: { label: 'Đã nghiệm thu & bàn giao', className: 'bg-emerald-100 text-emerald-800' },
    ADVANCE_REQUESTED: { label: 'Đang đề nghị tạm ứng', className: 'bg-violet-100 text-violet-800' },
    PAYMENT_REQUESTED: { label: 'Đã bàn giao • Chờ thanh toán', className: 'bg-teal-100 text-teal-800' },
    PAID: { label: 'Đã thanh toán hoàn tất', className: 'bg-emerald-600 text-white' },
};

interface ChainResponse {
    hasChain: boolean;
    currentRequestId?: number;
    rootPr?: {
        sourceRequestId: number;
        prCode: string;
        title: string;
        approvalStatus: string;
        purchaseCategory: string;
        estimatedTotal: number;
        linkedEquipmentCode?: string | null;
        cmmsCaseCode?: string | null;
        cmmsStatus?: string;
        handoverSummary?: {
            handoverDate?: string;
            handoverCode?: string;
            createdEquipmentCodes?: string[];
            inventoryReceiptCode?: string | null;
        } | null;
    } | null;
    children?: Array<{
        id: number;
        requestName: string;
        typeName: string;
        typePath: string;
        isCompleted: boolean;
        amount: number | null;
    }>;
}

export default function EquipmentChainCard({ requestId }: { requestId?: number | string }) {
    const [chain, setChain] = useState<ChainResponse | null>(null);

    useEffect(() => {
        const numId = Number(requestId);
        if (!numId) return;
        let active = true;
        axios
            .get(`/integrations/equipment/chain/${numId}`)
            .then((res: any) => {
                if (!active) return;
                const data = (res?.data ?? res) as ChainResponse;
                setChain(data?.hasChain ? data : null);
            })
            .catch(() => {
                if (active) setChain(null);
            });
        return () => {
            active = false;
        };
    }, [requestId]);

    if (!chain?.hasChain || !chain.rootPr) return null;

    const pr = chain.rootPr;
    const cmmsBadge =
        CMMS_STATUS_LABELS[pr.cmmsStatus || 'WAITING_CMMS'] || CMMS_STATUS_LABELS.WAITING_CMMS;
    const handover = pr.handoverSummary;

    return (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-emerald-200/70">
                <div className="flex items-center gap-2 font-bold text-emerald-900">
                    <Wrench className="size-4 text-emerald-700" />
                    <span>Chuỗi liên kết Mua sắm Thiết bị (DK Request ↔ App Thiết bị CMMS)</span>
                </div>
                <Badge className={cmmsBadge.className}>{cmmsBadge.label}</Badge>
            </div>

            <div className="mt-2.5 grid gap-2 text-xs sm:grid-cols-2">
                <div className="space-y-1">
                    <div className="text-muted-foreground">Phiếu Đề nghị mua gốc (PR):</div>
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                        <Link
                            to={`/equipment-purchase?view=detail&requestid=${pr.sourceRequestId}`}
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                            <Link2 className="size-3.5" />
                            {pr.prCode} — {pr.title}
                        </Link>
                    </div>
                    {pr.estimatedTotal > 0 && (
                        <div className="text-muted-foreground">
                            Dự toán: <b className="text-foreground">{pr.estimatedTotal.toLocaleString('vi-VN')} đ</b>
                            {pr.linkedEquipmentCode ? ` • Máy liên quan: ${pr.linkedEquipmentCode}` : ''}
                        </div>
                    )}
                </div>

                <div className="space-y-1">
                    <div className="text-muted-foreground">Hồ sơ tác nghiệp bên App Thiết bị (CMMS):</div>
                    <div className="font-semibold text-foreground">
                        {pr.cmmsCaseCode ? `Mã hồ sơ: ${pr.cmmsCaseCode}` : 'Chưa tạo hồ sơ bên CMMS'}
                    </div>
                    {handover && (
                        <div className="flex flex-wrap items-center gap-1.5 text-emerald-800">
                            <CheckCircle2 className="size-3.5 shrink-0" />
                            <span>
                                Bàn giao {handover.handoverCode || ''} ({handover.handoverDate || ''})
                                {handover.createdEquipmentCodes && handover.createdEquipmentCodes.length > 0
                                    ? ` • Mã TS: ${handover.createdEquipmentCodes.join(', ')}`
                                    : ''}
                                {handover.inventoryReceiptCode
                                    ? ` • Phiếu nhập kho: ${handover.inventoryReceiptCode}`
                                    : ''}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {chain.children && chain.children.length > 0 && (
                <div className="mt-3 border-t border-emerald-200/70 pt-2.5">
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Phiếu Tạm ứng / Thanh toán liên kết ({chain.children.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {chain.children.map((child) => {
                            const cleanPath = child.typePath.startsWith('/') ? child.typePath : `/${child.typePath}`;
                            const isCurrent = Number(child.id) === Number(chain.currentRequestId);
                            return (
                                <Link
                                    key={child.id}
                                    to={`${cleanPath}?view=detail&requestid=${child.id}`}
                                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition ${
                                        isCurrent
                                            ? 'border-primary bg-primary/10 font-bold text-primary'
                                            : 'border-border bg-card hover:border-primary/60'
                                    }`}
                                >
                                    <ArrowRight className="size-3" />
                                    <span>
                                        #{child.id} {child.typeName}
                                    </span>
                                    {child.amount ? (
                                        <span className="font-mono text-[11px] text-emerald-700">
                                            ({Number(child.amount).toLocaleString('vi-VN')}đ)
                                        </span>
                                    ) : null}
                                    <ExternalLink className="size-3 text-muted-foreground" />
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
