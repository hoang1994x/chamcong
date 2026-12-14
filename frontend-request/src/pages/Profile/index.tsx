import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { isStrongPassword } from 'validator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { updateAvatarService, changePasswordService } from '../../services/usersService';
import { fetchUser } from '../../redux/slice/userSlice';

function Profile() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const user = useSelector((state: any) => state.user?.userInfo || {});
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });
    const [error, setError] = useState<Record<string, string>>({});

    const handleChangeAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const formData = new FormData();
            formData.append('avatar', file);
            formData.append('id', user.id);

            try {
                await updateAvatarService(formData);
                await dispatch(fetchUser() as any);
            } catch (err: any) {
                toast.error('Cập nhật ảnh đại diện thất bại: ' + err.message);
                console.error('Error updating avatar:', err);
            }
        }
    };

    const handlePasswordChange = (field: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
        setPasswordData({
            ...passwordData,
            [field]: event.target.value,
        });

        setError({
            ...error,
            [field]: '',
        });
    };

    const handleUpdatePassword = async () => {
        const { currentPassword, newPassword, confirmPassword } = passwordData;

        if (!currentPassword) {
            setError({
                currentPassword: 'Vui lòng nhập mật khẩu hiện tại',
            });
            return;
        }

        if (!newPassword) {
            setError({
                ...error,
                newPassword: 'Vui lòng nhập mật khẩu mới',
            });
            return;
        }
        if (
            !isStrongPassword(newPassword, {
                minLength: 8,
                minLowercase: 1,
                minUppercase: 1,
                minNumbers: 1,
                minSymbols: 1,
            })
        ) {
            setError({
                ...error,
                newPassword:
                    'Mật khẩu mới phải có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt',
            });
            return;
        }

        if (newPassword === currentPassword) {
            setError({
                ...error,
                newPassword: 'Mật khẩu mới không được trùng với mật khẩu hiện tại',
            });
            return;
        }

        if (newPassword !== confirmPassword) {
            setError({
                ...error,
                confirmPassword: 'Mật khẩu mới và xác nhận mật khẩu không khớp',
            });
            return;
        }

        try {
            const result = await changePasswordService({
                id: user.id,
                currentPassword,
                newPassword,
            });
            if (result) {
                toast.success('Mật khẩu đã được cập nhật thành công!');
                setPasswordData({
                    currentPassword: '',
                    newPassword: '',
                    confirmPassword: '',
                });
                setError({});
            } else {
                toast.error('Cập nhật mật khẩu thất bại. Vui lòng thử lại!');
            }
        } catch (err: any) {
            const errorMessage = err?.message || 'Đã xảy ra lỗi khi cập nhật mật khẩu';
            toast.error(errorMessage);
        }
    };

    const handleCancel = () => {
        setPasswordData({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        });
        navigate('/');
    };

    // Check if user exists before rendering
    if (!user) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-muted/50">
                <p className="text-sm text-muted-foreground">Loading...</p>
            </div>
        );
    }

    const userInitial = (user.name || 'U').trim().charAt(0).toUpperCase();

    return (
        <div className="flex min-h-[93vh] w-full items-center justify-center bg-background p-2 sm:p-4 md:p-6">
            <Card className="w-full max-w-6xl p-4 sm:p-6 md:p-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
                    {/* Avatar & Basic Info */}
                    <div className="flex w-full flex-col items-center gap-4 lg:w-[32%]">
                        <div className="relative">
                            <Avatar className="size-32 border-4 border-background shadow-md sm:size-40 md:size-48">
                                <AvatarImage
                                    src={user.avatar}
                                    alt={user.name || 'User'}
                                    className="object-cover"
                                />
                                <AvatarFallback className="bg-primary/10 text-4xl font-bold text-primary">
                                    {userInitial}
                                </AvatarFallback>
                            </Avatar>
                            <label
                                aria-label="Cập nhật ảnh đại diện"
                                className="absolute right-1 bottom-1 flex size-9 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary/90 sm:size-11"
                            >
                                <Pencil className="size-4 sm:size-5" aria-hidden="true" />
                                <input
                                    type="file"
                                    onChange={handleChangeAvatar}
                                    accept="image/*"
                                    className="sr-only"
                                />
                            </label>
                        </div>

                        <Separator className="my-2" />

                        <h2 className="text-center text-xl font-bold break-words text-foreground sm:text-2xl">
                            {user.name || 'Tên người dùng'}
                        </h2>
                        <p className="text-center text-sm font-medium break-words text-primary sm:text-base">
                            {user.email || 'email@example.com'}
                        </p>
                    </div>

                    <div className="flex flex-1 flex-col gap-6">
                        {/* User Information Section */}
                        <Card className="gap-4 py-5 shadow-sm">
                            <CardHeader className="px-5 pb-0 sm:px-6">
                                <CardTitle className="text-lg font-bold sm:text-xl">
                                    Thông tin người dùng:
                                </CardTitle>
                            </CardHeader>
                            <div className="px-5 sm:px-6">
                                <Separator />
                            </div>
                            <CardContent className="grid grid-cols-1 gap-4 px-5 sm:px-6 md:grid-cols-2 md:gap-6">
                                <div className="flex flex-col gap-3.5">
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">Tên:</span>
                                        <span className="text-muted-foreground">{user.name || 'N/A'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">Phòng ban:</span>
                                        <span className="text-muted-foreground">{user.department || 'N/A'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">Chức vụ:</span>
                                        <span className="text-muted-foreground">{user.position || 'N/A'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">Trạng thái:</span>
                                        <Badge className="bg-success-soft text-success hover:bg-success-soft">
                                            Chính thức
                                        </Badge>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3.5">
                                    <div className="flex items-baseline gap-2 text-sm sm:text-base">
                                        <span className="w-[100px] shrink-0 font-semibold text-foreground">Email:</span>
                                        <span className="min-w-0 break-all text-muted-foreground">{user.email || 'N/A'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">SĐT:</span>
                                        <span className="text-muted-foreground">{user.phoneNumber || 'N/A'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">Giới tính:</span>
                                        <span className="text-muted-foreground">{user.sex || 'N/A'}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-sm sm:text-base">
                                        <span className="min-w-[100px] font-semibold text-foreground">Ngày sinh:</span>
                                        <span className="text-muted-foreground">
                                            {user.birthday || 'Chưa cập nhật'}
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Change Password Section */}
                        <Card className="gap-4 py-5 shadow-sm">
                            <CardHeader className="px-5 pb-0 sm:px-6">
                                <CardTitle className="text-lg font-bold sm:text-xl">
                                    Đổi mật khẩu:
                                </CardTitle>
                            </CardHeader>
                            <div className="px-5 sm:px-6">
                                <Separator />
                            </div>
                            <CardContent className="flex flex-col gap-6 px-5 sm:px-6 lg:flex-row lg:gap-8">
                                <div className="flex flex-1 flex-col gap-4">
                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor="current-password" className="sr-only">
                                            Mật khẩu hiện tại
                                        </Label>
                                        <Input
                                            id="current-password"
                                            type="password"
                                            placeholder="Mật khẩu hiện tại"
                                            value={passwordData.currentPassword}
                                            onChange={handlePasswordChange('currentPassword')}
                                            autoComplete="current-password"
                                            aria-invalid={!!error.currentPassword}
                                            className="h-10 text-sm"
                                        />
                                        {error.currentPassword && (
                                            <p className="text-xs text-destructive">{error.currentPassword}</p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor="new-password" className="sr-only">
                                            Mật khẩu mới
                                        </Label>
                                        <Input
                                            id="new-password"
                                            type="password"
                                            placeholder="Mật khẩu mới"
                                            value={passwordData.newPassword}
                                            onChange={handlePasswordChange('newPassword')}
                                            autoComplete="new-password"
                                            aria-invalid={!!error.newPassword}
                                            className="h-10 text-sm"
                                        />
                                        {error.newPassword && (
                                            <p className="text-xs text-destructive">{error.newPassword}</p>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-1.5">
                                        <Label htmlFor="confirm-password" className="sr-only">
                                            Nhập lại mật khẩu
                                        </Label>
                                        <Input
                                            id="confirm-password"
                                            type="password"
                                            placeholder="Nhập lại mật khẩu"
                                            value={passwordData.confirmPassword}
                                            onChange={handlePasswordChange('confirmPassword')}
                                            autoComplete="new-password"
                                            aria-invalid={!!error.confirmPassword}
                                            className="h-10 text-sm"
                                        />
                                        {error.confirmPassword && (
                                            <p className="text-xs text-destructive">{error.confirmPassword}</p>
                                        )}
                                    </div>

                                    <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                                        <Button
                                            type="button"
                                            onClick={handleUpdatePassword}
                                            className="px-6 font-bold uppercase"
                                        >
                                            CẬP NHẬT
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleCancel}
                                            className="px-6 font-bold uppercase"
                                        >
                                            QUAY LẠI
                                        </Button>
                                    </div>
                                </div>

                                <div className="flex flex-1 flex-col gap-3">
                                    <p className="text-sm text-muted-foreground">
                                        Mật khẩu tài khoản của bạn phải đáp ứng các yêu cầu sau:
                                    </p>
                                    <div className="flex flex-col gap-1.5 pl-4 text-sm text-foreground/90">
                                        <p>• Có ít nhất 8 ký tự</p>
                                        <p>• Có ít nhất một chữ hoa và một chữ thường</p>
                                        <p>• Có ít nhất một chữ số</p>
                                        <p>• Có ít nhất một ký tự đặc biệt</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </Card>
        </div>
    );
}

export default Profile;
