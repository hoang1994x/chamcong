import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Header from '../../component/LayoutComponent/Header';
import Sidebar from '../../component/LayoutComponent/Sidebar';
import LoadingPage from '../../component/SharedComponent/LoadingPage';
import { useSelector, useDispatch } from 'react-redux';
import { setActiveSideBar, setIsOpen } from '../../redux/slice/sidebarSlice';

function DefaultLayout({ children }: { children: React.ReactNode }) {
    const dispatch = useDispatch();
    const location = useLocation();
    const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 599.95px)').matches);

    useEffect(() => {
        const media = window.matchMedia('(max-width: 599.95px)');
        const onChange = () => setIsMobile(media.matches);
        media.addEventListener('change', onChange);
        onChange();
        return () => media.removeEventListener('change', onChange);
    }, []);

    const segments = location.pathname.split('/');
    const targetSegment = segments[1] || '';

    const isOpen = useSelector((state: any) => state.sidebar?.isOpen);
    const userInfo = useSelector((state: any) => state.user?.userInfo);

    useEffect(() => {
        if (isMobile) {
            dispatch(setIsOpen(false));
        }
    }, [isMobile, dispatch]);

    useEffect(() => {
        dispatch(setActiveSideBar(`/${targetSegment}`));
    }, [targetSegment, dispatch]);

    const handleSidebarClose = () => {
        if (isMobile) {
            dispatch(setIsOpen(false));
        }
    };

    const handleSidebarToggle = () => {
        dispatch(setIsOpen(!isOpen));
    };

    if (!userInfo || !userInfo.name) {
        return <LoadingPage />;
    }

    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-background">
            <Header onMenuButtonClick={handleSidebarToggle} />

            <div className="flex min-h-0 flex-1 overflow-hidden">
                {isMobile ? (
                    <Sheet open={isOpen} onOpenChange={(open) => { if (!open) handleSidebarClose(); }}>
                        <SheetContent side="left" showCloseButton={false} aria-describedby={undefined} className="w-[85vw] max-w-[300px] overflow-y-auto bg-card">
                            <SheetTitle className="sr-only">Menu điều hướng</SheetTitle>
                            <Sidebar />
                        </SheetContent>
                    </Sheet>
                ) : (
                    <aside
                        className={cn(
                            'z-[2] h-full shrink-0 overflow-x-hidden overflow-y-auto border-r border-border bg-card transition-[width] duration-[220ms] ease-in-out',
                            isOpen ? 'w-[268px]' : 'w-[76px]',
                        )}
                    >
                        <Sidebar />
                    </aside>
                )}

                <main className={cn('h-full min-w-0 flex-1 overflow-y-auto bg-background p-2 sm:p-3', isMobile && isOpen && 'hidden')}>
                    {children}
                </main>
            </div>
        </div>
    );
}

export default DefaultLayout;
