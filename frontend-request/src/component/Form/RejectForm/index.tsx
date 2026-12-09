import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

function RejectForm({ question = 'Bạn có chắc chắn muốn từ chối yêu cầu này?', onCancel, onSubmit }) {
    const [note, setNote] = useState('');
    const reasonId = useId();

    return (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-6 bg-background p-6">
            <h2 className="text-center text-lg font-bold text-destructive">{question}</h2>
            <div className="grid w-full max-w-[500px] gap-2">
                <Label htmlFor={reasonId}>Lý do</Label>
                <Textarea
                    id={reasonId}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Bạn bắt buộc phải nhập lý do từ chối"
                    rows={3}
                />
            </div>
            <div className="flex flex-wrap justify-center gap-3">
                <Button type="button" variant="outline" className="min-w-[110px]" onClick={onCancel}>
                    Hủy
                </Button>
                <Button
                    type="button"
                    variant="destructive"
                    className="min-w-[110px]"
                    onClick={() => onSubmit({ note })}
                    disabled={!note.trim()}
                >
                    Từ chối
                </Button>
            </div>
        </div>
    );
}

export default RejectForm;
