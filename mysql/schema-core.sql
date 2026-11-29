CREATE DATABASE IF NOT EXISTS `mitacosql`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `mitacosql`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW IF EXISTS `vw_chamcong_hrm`;
DROP VIEW IF EXISTS `vw_nhanvien_hrm`;

DROP TABLE IF EXISTS `CheckInOut`;
DROP TABLE IF EXISTS `CheckInOutTemp`;
DROP TABLE IF EXISTS `NHANVIEN`;
DROP TABLE IF EXISTS `MAYCHAMCONG`;
DROP TABLE IF EXISTS `CHUCVU`;
DROP TABLE IF EXISTS `PHONGBAN`;
DROP TABLE IF EXISTS `KHUVUC`;
DROP TABLE IF EXISTS `CONGTY`;

CREATE TABLE `CONGTY` (
  `MaCongTy` char(7) NOT NULL,
  `TenCongTy` varchar(50) DEFAULT NULL,
  `DiaChi` varchar(100) DEFAULT NULL,
  `DienThoai` varchar(15) DEFAULT NULL,
  `Fax` varchar(15) DEFAULT NULL,
  `MaSoThue` varchar(15) DEFAULT NULL,
  `Website` varchar(30) DEFAULT NULL,
  `Email` varchar(30) DEFAULT NULL,
  `Logo` longblob DEFAULT NULL,
  PRIMARY KEY (`MaCongTy`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `KHUVUC` (
  `MaKhuVuc` char(7) NOT NULL,
  `MaCongTy` char(7) DEFAULT NULL,
  `TenKhuVuc` varchar(50) DEFAULT NULL,
  `DiaChiKhuVuc` varchar(100) DEFAULT NULL,
  `NguoiLienHe` varchar(30) DEFAULT NULL,
  `DienThoaiLienHe` varchar(15) DEFAULT NULL,
  PRIMARY KEY (`MaKhuVuc`),
  KEY `idx_KHUVUC_MaCongTy` (`MaCongTy`),
  CONSTRAINT `fk_KHUVUC_CONGTY_MaCongTy`
    FOREIGN KEY (`MaCongTy`) REFERENCES `CONGTY` (`MaCongTy`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `PHONGBAN` (
  `MaPhongBan` char(7) NOT NULL,
  `MaCongTy` char(7) DEFAULT NULL,
  `MaKhuVuc` char(7) DEFAULT NULL,
  `TenPhongBan` varchar(50) DEFAULT NULL,
  `SoTienSanLuong` decimal(19,4) DEFAULT NULL,
  PRIMARY KEY (`MaPhongBan`),
  KEY `idx_PHONGBAN_MaCongTy` (`MaCongTy`),
  KEY `idx_PHONGBAN_MaKhuVuc` (`MaKhuVuc`),
  CONSTRAINT `fk_PHONGBAN_CONGTY_MaCongTy`
    FOREIGN KEY (`MaCongTy`) REFERENCES `CONGTY` (`MaCongTy`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `CHUCVU` (
  `MaChucVu` char(7) NOT NULL,
  `MaCongTy` char(7) DEFAULT NULL,
  `MaKhuVuc` char(7) DEFAULT NULL,
  `MaPhongBan` char(7) DEFAULT NULL,
  `TenChucVu` varchar(30) DEFAULT NULL,
  PRIMARY KEY (`MaChucVu`),
  KEY `idx_CHUCVU_MaCongTy` (`MaCongTy`),
  KEY `idx_CHUCVU_MaKhuVuc` (`MaKhuVuc`),
  KEY `idx_CHUCVU_MaPhongBan` (`MaPhongBan`),
  CONSTRAINT `fk_CHUCVU_CONGTY_MaCongTy`
    FOREIGN KEY (`MaCongTy`) REFERENCES `CONGTY` (`MaCongTy`),
  CONSTRAINT `fk_CHUCVU_PHONGBAN_MaPhongBan`
    FOREIGN KEY (`MaPhongBan`) REFERENCES `PHONGBAN` (`MaPhongBan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `MAYCHAMCONG` (
  `MaMCC` char(8) NOT NULL,
  `TenMCC` varchar(30) DEFAULT NULL,
  `IDMCC` int DEFAULT NULL,
  `KieuKetNoi` varchar(20) DEFAULT NULL,
  `DiaChiIP` varchar(20) DEFAULT NULL,
  `Port` int DEFAULT NULL,
  `CongCOM` int DEFAULT NULL,
  `TocDoTruyen` char(6) DEFAULT NULL,
  `DiaChiWeb` varchar(50) DEFAULT NULL,
  `NgayDangKyTenMien` datetime(3) DEFAULT NULL,
  `SuDungWeb` tinyint(1) DEFAULT NULL,
  `Serial` varchar(20) DEFAULT NULL,
  `SoDangKy` varchar(20) DEFAULT NULL,
  `TrangThai` tinyint(1) DEFAULT NULL,
  `TrangThaiMay` int DEFAULT NULL,
  PRIMARY KEY (`MaMCC`),
  KEY `idx_MAYCHAMCONG_IDMCC` (`IDMCC`),
  KEY `idx_MAYCHAMCONG_Serial` (`Serial`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `NHANVIEN` (
  `MaNhanVien` varchar(20) NOT NULL,
  `TenNhanVien` varchar(100) DEFAULT NULL,
  `MaChamCong` int NOT NULL,
  `TenChamCong` varchar(100) DEFAULT NULL,
  `MaThe` varchar(20) DEFAULT NULL,
  `UserPassWord` varchar(50) DEFAULT NULL,
  `PhanQuyen` int DEFAULT NULL,
  `UserEnable` varchar(10) DEFAULT NULL,
  `GioiTinh` tinyint(1) DEFAULT NULL,
  `NgayVaoLamViec` datetime(3) DEFAULT NULL,
  `ChucVu` varchar(50) DEFAULT NULL,
  `NgaySinh` datetime(3) DEFAULT NULL,
  `NoiSinh` varchar(100) DEFAULT NULL,
  `LoaiNhanVien` varchar(20) DEFAULT NULL,
  `NgayKyHopDong` datetime(3) DEFAULT NULL,
  `ThoiHanHopDong` double DEFAULT NULL,
  `CMND` varchar(50) DEFAULT NULL,
  `NgayCap` datetime(3) DEFAULT NULL,
  `NoiCap` varchar(100) DEFAULT NULL,
  `DienThoaiLienHe` varchar(20) DEFAULT NULL,
  `Email` varchar(50) DEFAULT NULL,
  `NgayPhep` double DEFAULT NULL,
  `HinhAnh` longblob DEFAULT NULL,
  `TienLuong` decimal(19,4) DEFAULT NULL,
  `LuongHopDong` decimal(19,4) DEFAULT NULL,
  `DanToc` varchar(30) DEFAULT NULL,
  `QuocTich` varchar(50) DEFAULT NULL,
  `TrinhDo` varchar(50) DEFAULT NULL,
  `Skype` varchar(50) DEFAULT NULL,
  `Yahoo` varchar(50) DEFAULT NULL,
  `Facebook` varchar(50) DEFAULT NULL,
  `MaCongTy` char(7) DEFAULT NULL,
  `MaKhuVuc` char(7) DEFAULT NULL,
  `MaPhongBan` char(7) DEFAULT NULL,
  `MaChucVu` char(7) DEFAULT NULL,
  `PassWord` varchar(50) DEFAULT NULL,
  `DangThamGiaBaoHiem` tinyint(1) DEFAULT NULL,
  `NghiViecTamThoi` tinyint(1) DEFAULT NULL,
  `TinhLuongTheo` tinyint(1) DEFAULT NULL,
  `SanPhamOrCongDoan` tinyint(1) DEFAULT NULL,
  `NhanVienMoi` tinyint(1) DEFAULT NULL,
  `GhiChu` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`MaChamCong`),
  KEY `idx_NHANVIEN_MaNhanVien` (`MaNhanVien`),
  KEY `idx_NHANVIEN_MaCongTy` (`MaCongTy`),
  KEY `idx_NHANVIEN_MaKhuVuc` (`MaKhuVuc`),
  KEY `idx_NHANVIEN_MaPhongBan` (`MaPhongBan`),
  KEY `idx_NHANVIEN_MaChucVu` (`MaChucVu`),
  CONSTRAINT `fk_NHANVIEN_CONGTY_MaCongTy`
    FOREIGN KEY (`MaCongTy`) REFERENCES `CONGTY` (`MaCongTy`),
  CONSTRAINT `fk_NHANVIEN_PHONGBAN_MaPhongBan`
    FOREIGN KEY (`MaPhongBan`) REFERENCES `PHONGBAN` (`MaPhongBan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `CheckInOutTemp` (
  `ID` int DEFAULT NULL,
  `MaChamCong` int DEFAULT NULL,
  `NgayCham` datetime(3) DEFAULT NULL,
  `GioCham` datetime(3) DEFAULT NULL,
  `KieuCham` varchar(10) DEFAULT NULL,
  `NguonCham` varchar(10) DEFAULT NULL,
  `MaSoMay` int DEFAULT NULL,
  `TenMay` varchar(50) DEFAULT NULL,
  KEY `idx_CheckInOutTemp_ID` (`ID`),
  KEY `idx_CheckInOutTemp_MaChamCong` (`MaChamCong`),
  KEY `idx_CheckInOutTemp_GioCham` (`GioCham`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `CheckInOut` (
  `ID` int NOT NULL AUTO_INCREMENT,
  `MaChamCong` int DEFAULT NULL,
  `NgayCham` datetime(3) DEFAULT NULL,
  `GioCham` datetime(3) DEFAULT NULL,
  `KieuCham` varchar(10) DEFAULT NULL,
  `NguonCham` varchar(20) DEFAULT NULL,
  `MaSoMay` int DEFAULT NULL,
  `TenMay` varchar(30) DEFAULT NULL,
  PRIMARY KEY (`ID`),
  KEY `idx_CheckInOut_MaChamCong` (`MaChamCong`),
  KEY `idx_CheckInOut_NgayCham` (`NgayCham`),
  KEY `idx_CheckInOut_GioCham` (`GioCham`),
  KEY `idx_CheckInOut_MaSoMay` (`MaSoMay`),
  CONSTRAINT `fk_CheckInOut_NHANVIEN_MaChamCong`
    FOREIGN KEY (`MaChamCong`) REFERENCES `NHANVIEN` (`MaChamCong`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE OR REPLACE VIEW `vw_nhanvien_hrm` AS
SELECT
  nv.`MaChamCong`,
  nv.`MaNhanVien`,
  nv.`TenNhanVien`,
  nv.`TenChamCong`,
  nv.`MaThe`,
  nv.`DienThoaiLienHe`,
  nv.`Email`,
  nv.`NgayVaoLamViec`,
  nv.`NgaySinh`,
  nv.`LoaiNhanVien`,
  nv.`ChucVu`,
  nv.`MaCongTy`,
  ct.`TenCongTy`,
  nv.`MaKhuVuc`,
  kv.`TenKhuVuc`,
  nv.`MaPhongBan`,
  pb.`TenPhongBan`,
  nv.`MaChucVu`,
  cv.`TenChucVu`,
  nv.`DangThamGiaBaoHiem`,
  nv.`NghiViecTamThoi`,
  nv.`TinhLuongTheo`,
  nv.`NhanVienMoi`,
  nv.`GhiChu`
FROM `NHANVIEN` nv
LEFT JOIN `CONGTY` ct ON ct.`MaCongTy` = nv.`MaCongTy`
LEFT JOIN `KHUVUC` kv ON kv.`MaKhuVuc` = nv.`MaKhuVuc`
LEFT JOIN `PHONGBAN` pb ON pb.`MaPhongBan` = nv.`MaPhongBan`
LEFT JOIN `CHUCVU` cv ON cv.`MaChucVu` = nv.`MaChucVu`;

CREATE OR REPLACE VIEW `vw_chamcong_hrm` AS
SELECT
  cio.`ID`,
  cio.`MaChamCong`,
  nv.`MaNhanVien`,
  nv.`TenNhanVien`,
  nv.`TenChamCong`,
  cio.`NgayCham`,
  cio.`GioCham`,
  cio.`KieuCham`,
  cio.`NguonCham`,
  cio.`MaSoMay`,
  cio.`TenMay`,
  nv.`MaCongTy`,
  ct.`TenCongTy`,
  nv.`MaKhuVuc`,
  kv.`TenKhuVuc`,
  nv.`MaPhongBan`,
  pb.`TenPhongBan`
FROM `CheckInOut` cio
LEFT JOIN `NHANVIEN` nv ON nv.`MaChamCong` = cio.`MaChamCong`
LEFT JOIN `CONGTY` ct ON ct.`MaCongTy` = nv.`MaCongTy`
LEFT JOIN `KHUVUC` kv ON kv.`MaKhuVuc` = nv.`MaKhuVuc`
LEFT JOIN `PHONGBAN` pb ON pb.`MaPhongBan` = nv.`MaPhongBan`;

SET FOREIGN_KEY_CHECKS = 1;
