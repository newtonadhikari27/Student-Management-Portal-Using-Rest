CREATE DATABASE IF NOT EXISTS student_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE student_management;

-- ------------------------------------------------------------
-- Full table (fresh installations)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS students (
  id            INT AUTO_INCREMENT PRIMARY KEY,             -- unique student ID, generated automatically
  roll_number   VARCHAR(20) UNIQUE,                         -- unique roll number (required by the app)
  full_name     VARCHAR(100) NOT NULL,                      -- student's full name (required)
  gender        VARCHAR(10),                                -- Male / Female / Other (required by the app)
  email         VARCHAR(100) NOT NULL UNIQUE,               -- unique email (required, prevents duplicates)
  date_of_birth DATE,                                       -- optional, stored as YYYY-MM-DD
  phone         VARCHAR(20),                                -- optional phone number
  course        VARCHAR(100),                               -- optional course name
  department    VARCHAR(100),                               -- optional department name
  semester      INT,                                        -- optional semester 1-8
  address       TEXT,                                       -- optional address
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP -- filled in automatically on INSERT
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;
