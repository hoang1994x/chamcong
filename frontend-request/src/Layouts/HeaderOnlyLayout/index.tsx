import Header from '../../component/LayoutComponent/Header';
import LoadingPage from '../../component/SharedComponent/LoadingPage';
import { useSelector } from 'react-redux';

function HeaderOnlyLayout({ children }: { children: React.ReactNode }) {
    const userInfo = useSelector((state: any) => state.user?.userInfo || {});

    if (userInfo.name === '') {
        return <LoadingPage />;
    }
    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-background">
            <Header />
            <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
        </div>
    );
}

export default HeaderOnlyLayout;
