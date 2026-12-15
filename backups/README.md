# Sao lưu Dữ liệu (`backups/`)

Thư mục `backups/db/` lưu các bản sao lưu cơ sở dữ liệu MySQL cục bộ (ví dụ: `backup_dkdatabase_*.sql`, `backup_mitacosql_*.sql`, `att_backup_*.sql`).

- Các tệp `.sql`, `.gz`, `.zip` trong `backups/db/` được loại trừ khỏi Git (`.gitignore`) và Docker (`.dockerignore`).
- Script `npm run db:unify:phase1` (`scripts/unify-db-phase1.mjs`) sẽ tự động xuất bản sao lưu mới vào `backups/db/`.

## Khôi phục nhanh (MySQL)

```powershell
mysql -u root -p dkpharma_db < backups\db\<ten-file-backup>.sql
```
