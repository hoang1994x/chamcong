import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import SearchableSelect from '@/component/SharedComponent/SearchableSelect';
import { useState, useEffect, useId } from 'react';
import { getAllUsersService } from '../../../services/usersService';

function ForwardForm({ onCancel, onSubmit }) {
    const approverId = useId();
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await getAllUsersService();
                setUsers(response);
            } catch (error) {
                console.error('Error fetching users:', error);
            }
        };
        fetchUsers();
    }, []);

    const handleSubmit = () => {
        if (!selectedUser) return;
        onSubmit({ new_user_id: selectedUser.id });
    };

    return (
        <div className="grid gap-5 p-2">
            <h2 className="text-center text-lg font-bold text-primary">Chuyển yêu cầu phê duyệt</h2>
            <div className="grid gap-2">
                <Label htmlFor={approverId}>Người phê duyệt (*)</Label>
                <SearchableSelect
                    id={approverId}
                    options={users.map((user) => ({
                        value: String(user.id),
                        label: user.name,
                        description: user.department,
                        raw: user,
                    }))}
                    value={selectedUser ? String(selectedUser.id) : ''}
                    onChange={(_value, option) => setSelectedUser(option?.raw ?? null)}
                    error={!selectedUser}
                    clearable
                />
                {!selectedUser && <p className="text-xs text-destructive">Vui lòng chọn người phê duyệt</p>}
            </div>
            <div className="flex flex-wrap justify-end gap-3">
                <Button type="button" variant="outline" className="min-w-[110px]" onClick={onCancel}>
                    Huỷ
                </Button>
                <Button type="button" className="min-w-[110px]" onClick={handleSubmit} disabled={!selectedUser}>
                    Chuyển
                </Button>
            </div>
        </div>
    );
}

export default ForwardForm;
