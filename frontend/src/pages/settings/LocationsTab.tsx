import type { Dispatch, FormEvent, SetStateAction } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit2,
  Factory,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { GeneralSettings, LocationFormState, LocationItem } from './types';

export interface LocationsTabProps {
  general: GeneralSettings;
  loading: boolean;
  readOnly: boolean;
  locations: LocationItem[];
  editingLocId: number | null;
  newLoc: LocationFormState;
  setNewLoc: Dispatch<SetStateAction<LocationFormState>>;
  onToggleRequireGps: (nextValue: boolean) => void;
  onToggleRequireNativeApp: (nextValue: boolean) => void;
  onEditLocation: (loc: LocationItem) => void;
  onCancelEditLocation: () => void;
  onDeleteLocation: (id: number) => void;
  onGetMyCoords: () => void;
  onSubmitLocation: (e: FormEvent<HTMLFormElement>) => void;
}

export default function LocationsTab({
  general,
  loading,
  readOnly,
  locations,
  editingLocId,
  newLoc,
  setNewLoc,
  onToggleRequireGps,
  onToggleRequireNativeApp,
  onEditLocation,
  onCancelEditLocation,
  onDeleteLocation,
  onGetMyCoords,
  onSubmitLocation,
}: LocationsTabProps) {
  const gpsEnabled = general.requireGpsVerification !== false;
  const nativeOnly = Boolean(general.requireNativeAppForGps);

  return (
    <div className="flex flex-col gap-6">
      {/* Cài đặt xác minh GPS toàn hệ thống */}
      <Card
        className={cn(
          'py-4',
          gpsEnabled ? 'border-success/40 bg-success-soft' : 'border-warning/40 bg-warning-soft',
        )}
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5">
          <div className="flex max-w-[640px] items-start gap-2.5">
            <MapPin
              className={cn('mt-0.5 size-5 shrink-0', gpsEnabled ? 'text-success' : 'text-warning')}
              aria-hidden="true"
            />
            <div>
              <div className="text-[0.95rem] font-bold text-foreground">
                Xác minh vị trí GPS khi chấm công di động
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {gpsEnabled
                  ? 'Đang BẬT: Nhân viên bắt buộc phải bật định vị và đứng trong bán kính cho phép của địa điểm công ty mới chấm công được.'
                  : 'Đang TẮT: Bỏ qua kiểm tra khoảng cách GPS (cho phép chấm công từ xa hoặc khi thiết bị không bắt được GPS).'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Switch
              id="require-gps-verification"
              disabled={readOnly || loading}
              checked={gpsEnabled}
              onCheckedChange={onToggleRequireGps}
            />
            <Label
              htmlFor="require-gps-verification"
              className={cn(
                'text-sm font-semibold',
                gpsEnabled ? 'text-success' : 'text-warning',
                readOnly || loading ? 'cursor-not-allowed' : 'cursor-pointer',
              )}
            >
              {gpsEnabled ? 'Bắt buộc GPS' : 'Không bắt buộc GPS'}
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Bật/Tắt chế độ chỉ cho phép chấm công GPS qua App Mobile Native */}
      <Card
        className={cn(
          'py-4',
          nativeOnly ? 'border-info/40 bg-info-soft' : 'border-border bg-muted',
        )}
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5">
          <div className="max-w-[680px]">
            <div className="text-[0.95rem] font-bold text-foreground">
              Chống Fake GPS: Chỉ cho phép chấm công GPS trên App Mobile Native
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {nativeOnly
                ? 'ĐANG BẬT: Chặn chấm công GPS từ trình duyệt Web (Chrome/Safari); chỉ App Mobile DKPharma (có kiểm tra Mock Location) mới chấm được.'
                : 'ĐANG TẮT: Cho phép chấm công GPS từ cả trình duyệt Web lẫn App Mobile Native (vẫn chặn nếu phát hiện Fake GPS từ App Native).'}
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-1.5">
            <Switch
              id="require-native-app-gps"
              disabled={readOnly || loading}
              checked={nativeOnly}
              onCheckedChange={onToggleRequireNativeApp}
            />
            <Label
              htmlFor="require-native-app-gps"
              className={cn(
                'text-sm font-semibold',
                nativeOnly ? 'text-info' : 'text-muted-foreground',
                readOnly || loading ? 'cursor-not-allowed' : 'cursor-pointer',
              )}
            >
              {nativeOnly ? 'Chỉ App Native' : 'Web + App Native'}
            </Label>
          </div>
        </CardContent>
      </Card>

      {/* Danh sách địa điểm hiện có */}
      <Card className="gap-4">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base font-semibold">
            Danh sách Văn phòng Trụ sở &amp; Nhà máy các tỉnh ({locations.length})
          </CardTitle>
          <span className="text-xs text-muted-foreground">
            Hệ thống tự động so khớp địa điểm gần nhất khi nhân viên chấm công
          </span>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead className="w-[130px]">Mã</TableHead>
                <TableHead>Tên địa điểm</TableHead>
                <TableHead className="w-[220px]">Tọa độ GPS</TableHead>
                <TableHead className="w-[100px]">Bán kính</TableHead>
                <TableHead className="w-[150px]">IP Wi-Fi giới hạn</TableHead>
                <TableHead className="w-[120px]">Bản đồ</TableHead>
                {!readOnly && <TableHead className="w-[90px] text-center">Thao tác</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {locations.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={readOnly ? 6 : 7}
                    className="py-6 text-center text-muted-foreground"
                  >
                    Chưa có địa điểm nào
                  </TableCell>
                </TableRow>
              ) : (
                locations.map((loc) => (
                  <TableRow
                    key={loc.id}
                    className={cn(editingLocId === loc.id && 'bg-success-soft/60')}
                  >
                    <TableCell className="font-bold">{loc.code}</TableCell>
                    <TableCell className="whitespace-normal">
                      <div className="flex items-center gap-1.5">
                        {loc.code.includes('FACTORY') || loc.code.includes('NM') ? (
                          <Factory className="size-4 shrink-0 text-success" aria-hidden="true" />
                        ) : (
                          <Building2 className="size-4 shrink-0 text-info" aria-hidden="true" />
                        )}
                        <strong className="font-semibold text-foreground">{loc.name}</strong>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs tabular-nums">
                        {loc.latitude}, {loc.longitude}
                      </code>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className="bg-success-soft font-semibold text-success tabular-nums"
                      >
                        {loc.radiusMeters}m
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {loc.allowedIps || (
                        <span className="text-muted-foreground">Mọi IP / 4G</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <a
                        href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-info hover:underline"
                      >
                        <Navigation className="size-3" aria-hidden="true" />
                        <span>Google Maps</span>
                      </a>
                    </TableCell>
                    {!readOnly && (
                      <TableCell className="text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => onEditLocation(loc)}
                            title="Chỉnh sửa địa điểm này"
                            aria-label={`Chỉnh sửa địa điểm ${loc.name}`}
                          >
                            <Edit2 className="size-3.5 text-info" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => onDeleteLocation(loc.id)}
                            title="Xóa địa điểm"
                            aria-label={`Xóa địa điểm ${loc.name}`}
                          >
                            <Trash2 className="size-3.5 text-destructive" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {!readOnly && (
        <Card className={cn('max-w-[800px] gap-4', editingLocId && 'border-2 border-success')}>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-1.5 text-base font-semibold">
              {editingLocId ? (
                <Edit2 className="size-4 text-success" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )}
              <span>
                {editingLocId
                  ? `Chỉnh sửa địa điểm (ID #${editingLocId})`
                  : 'Thêm địa điểm Văn phòng / Nhà máy mới'}
              </span>
            </CardTitle>
            {editingLocId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCancelEditLocation}
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Hủy chế độ sửa</span>
              </Button>
            )}
          </CardHeader>

          <CardContent>
            <form onSubmit={onSubmitLocation} className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
                <div className="grid gap-1.5">
                  <Label htmlFor="loc-code">Mã địa điểm (In hoa, không dấu)</Label>
                  <Input
                    id="loc-code"
                    type="text"
                    required
                    placeholder="VD: DKP_FACTORY, DKP_HQ, NM_QUY_NHON"
                    value={newLoc.code}
                    onChange={(e) => setNewLoc({ ...newLoc, code: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="loc-name">Tên địa điểm (Trụ sở chính hoặc Nhà máy)</Label>
                  <Input
                    id="loc-name"
                    type="text"
                    required
                    placeholder="VD: Nhà máy Dược phẩm DK Pharma - Bắc Ninh"
                    value={newLoc.name}
                    onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="loc-lat">Vĩ độ (Latitude)</Label>
                  <Input
                    id="loc-lat"
                    type="number"
                    step="any"
                    required
                    placeholder="VD: 21.178100"
                    value={newLoc.latitude}
                    onChange={(e) => setNewLoc({ ...newLoc, latitude: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="loc-lng">Kinh độ (Longitude)</Label>
                  <Input
                    id="loc-lng"
                    type="number"
                    step="any"
                    required
                    placeholder="VD: 106.071000"
                    value={newLoc.longitude}
                    onChange={(e) => setNewLoc({ ...newLoc, longitude: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={onGetMyCoords}
                >
                  <MapPin className="size-3.5" aria-hidden="true" />
                  <span>Điền tọa độ GPS hiện tại của tôi vào form</span>
                </Button>
                <Button type="button" variant="outline" size="sm" asChild>
                  <a
                    href={`https://www.google.com/maps?q=${newLoc.latitude},${newLoc.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Navigation className="size-3.5" aria-hidden="true" />
                    <span>Xem thử trên Google Maps</span>
                  </a>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr]">
                <div className="grid gap-1.5">
                  <Label htmlFor="loc-radius">Bán kính cho phép (mét)</Label>
                  <Input
                    id="loc-radius"
                    type="number"
                    min={10}
                    max={10000}
                    required
                    value={newLoc.radiusMeters}
                    onChange={(e) =>
                      setNewLoc({ ...newLoc, radiusMeters: Number(e.target.value) })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Nhà máy nên để 300m - 500m; Trụ sở VP: 150m - 200m
                  </p>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="loc-allowed-ips">Khóa theo IP Wi-Fi công ty (tùy chọn)</Label>
                  <Input
                    id="loc-allowed-ips"
                    type="text"
                    placeholder="VD: 113.190.23.4, 14.238.12.5 (để trống nếu cho phép 4G)"
                    value={newLoc.allowedIps}
                    onChange={(e) => setNewLoc({ ...newLoc, allowedIps: e.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Nhập IP tĩnh nếu muốn bắt buộc phải dùng Wi-Fi nội bộ nhà máy
                  </p>
                </div>
              </div>

              <Button type="submit" className="mt-1 w-full">
                {editingLocId ? (
                  <>
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>Cập nhật thông tin địa điểm</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Lưu địa điểm mới vào hệ thống</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
