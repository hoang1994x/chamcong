import { Button } from '@/components/ui/button';

function ConfirmForm({ question = 'Bạn có chắc chắn muốn xác nhận yêu cầu này?', onCancel, onSubmit }) {
    return (
        <div className="flex min-h-[200px] flex-col items-center justify-center gap-6 bg-background">
            <h2 className="text-center text-lg font-bold text-primary">{question}</h2>
            <div className="flex flex-wrap justify-center gap-3">
                <Button type="button" variant="outline" className="min-w-[110px]" onClick={onCancel}>
                    Huỷ
                </Button>
                <Button type="button" className="min-w-[110px]" onClick={onSubmit}>
                    Xác nhận
                </Button>
            </div>
        </div>
    );
}

export default ConfirmForm;
