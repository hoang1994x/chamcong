import React from 'react';
import { Badge } from '@/components/ui/badge';

interface PermissionMatrixTabProps {
    permissionsGrouped: Record<string, any[]>;
}

const PermissionMatrixTab: React.FC<PermissionMatrixTabProps> = ({ permissionsGrouped }) => {
    return (
        <div className="p-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {Object.entries(permissionsGrouped).map(([moduleName, perms]) => (
                    <div
                        key={moduleName}
                        className="h-full rounded-xl border border-border bg-card p-5 shadow-xs"
                    >
                        <div className="mb-4 flex items-center gap-3">
                            <Badge className="font-bold">{moduleName}</Badge>
                            <h3 className="text-base font-bold text-foreground">
                                Phân hệ {moduleName}
                            </h3>
                        </div>
                        <div className="space-y-2">
                            {(perms as any[]).map((p: any) => (
                                <div
                                    key={p.code}
                                    className="flex items-center justify-between gap-3 rounded-lg bg-muted p-3"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-foreground">
                                            {p.name}
                                        </p>
                                        <p className="block text-xs text-muted-foreground">
                                            {p.description}
                                        </p>
                                    </div>
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 font-mono text-xs"
                                    >
                                        {p.code}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default PermissionMatrixTab;
