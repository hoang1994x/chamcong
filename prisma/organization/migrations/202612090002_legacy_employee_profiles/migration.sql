-- CreateTable
CREATE TABLE `legacy_employee_profiles` (
    `employee_id` INTEGER NOT NULL,
    `machine_user_id` INTEGER NULL,
    `machine_name` VARCHAR(255) NULL,
    `gender` VARCHAR(12) NOT NULL,
    `probation` BOOLEAN NOT NULL DEFAULT false,
    `note` TEXT NULL,
    `id_card` VARCHAR(50) NULL,
    `base_salary` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `insurance_salary` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `taxable_allowance` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `non_taxable_allowance` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `dependent_count` INTEGER NOT NULL DEFAULT 0,
    `tax_code` VARCHAR(50) NULL,
    `bank_name` VARCHAR(100) NULL,
    `bank_account` VARCHAR(50) NULL,

    INDEX `legacy_employee_profiles_machine_user_id_idx`(`machine_user_id`),
    PRIMARY KEY (`employee_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `legacy_employee_profiles` ADD CONSTRAINT `legacy_employee_profiles_employee_id_fkey` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

