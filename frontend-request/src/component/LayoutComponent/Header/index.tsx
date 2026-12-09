import { Menu, PanelLeftClose } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Avatar from '../../SharedComponent/Avatar';
import Notification from '../../SharedComponent/Notification';
import { logo } from '../../../assets/images';
import { Link } from 'react-router-dom';
import Search from '../../SharedComponent/Search';
import { useSelector, useDispatch } from 'react-redux';
import { setIsOpen } from '../../../redux/slice/sidebarSlice';

function Header({ onMenuButtonClick }: { onMenuButtonClick?: () => void } = {}) {
    const isSidebarOpen = useSelector((state: any) => state.sidebar?.isOpen);
    const dispatch = useDispatch();

    function handleMenuClick() {
        if (onMenuButtonClick) {
            onMenuButtonClick();
        } else {
            dispatch(setIsOpen(!isSidebarOpen));
        }
    }

    return (
        <header className="z-10 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-card/95 px-3 text-foreground backdrop-blur-md sm:px-5">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleMenuClick}
                aria-label="Đóng mở thanh điều hướng"
                aria-expanded={Boolean(isSidebarOpen)}
            >
                {isSidebarOpen ? <PanelLeftClose aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </Button>

            <Link to="/" className="flex h-full shrink-0 items-center gap-2.5 pl-1 no-underline">
                <img src={logo} alt="DK Pharma Logo" className="block max-h-9 w-auto" />
                <span className="hidden items-center gap-2 min-[900px]:flex">
                    <span className="text-lg font-extrabold tracking-tight whitespace-nowrap text-primary">DK REQUEST</span>
                    <Badge variant="secondary" className="border-border text-primary">Enterprise</Badge>
                </span>
            </Link>

            <div className="flex-1" />
            <div className="hidden min-w-0 basis-[260px] min-[600px]:block min-[900px]:basis-[360px]">
                <Search />
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <Notification />
                <Avatar />
            </div>
        </header>
    );
}

export default Header;
