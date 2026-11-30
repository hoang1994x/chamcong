#!/bin/bash
set -e
echo "[chamcong-init] Fast-importing /import/mitacosql-core-data.sql in a single transaction..."
{
  echo "USE \`${MYSQL_DATABASE}\`;"
  echo "SET autocommit=0;"
  echo "SET unique_checks=0;"
  echo "SET foreign_key_checks=0;"
  cat /import/mitacosql-core-data.sql
  echo ""
  echo "COMMIT;"
  echo "SET unique_checks=1;"
  echo "SET foreign_key_checks=1;"
} | mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" "${MYSQL_DATABASE}"
echo "[chamcong-init] Fast import completed."
