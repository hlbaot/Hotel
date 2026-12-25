package com.example.backend.core.enums;

// File này là kiểu dữ liệu cơ bản của Java, không cần import thêm thư viện ngoài nào.

/**
 * TẦNG: core/enums (Định nghĩa kiểu dữ liệu cố định trong hệ thống)
 * NHIỆM VỤ: Liệt kê các vai trò hợp lệ của người dùng trong hệ thống quản lý phòng trọ.
 * KHÔNG ĐƯỢC LÀM: Không chứa code logic xử lý, không truy vấn database.
 * 
 * KHÁI NIỆM OOP:
 * - Enum (Enumeration) là một kiểu dữ liệu đặc biệt dùng để gom nhóm các hằng số không đổi.
 * - Giúp code an toàn, tránh việc gõ sai chuỗi (ví dụ: gõ nhầm "admn" thay vì "ADMIN").
 */
public enum Role {

    /**
     * Vai trò Quản trị viên (Chủ nhà trọ): có toàn quyền quản lý phòng, duyệt yêu cầu, tạo hóa đơn.
     */
    ADMIN,

    /**
     * Vai trò Khách thuê trọ: người tìm thuê phòng và theo dõi hợp đồng, hóa đơn của mình.
     */
    CUSTOMER;

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: User (để gán quyền), UserRepository (để đọc role từ DB), AuthService (để gán role mặc định).
     * - Gọi tới: Không gọi tới file nào khác.
     */
}
