package com.example.backend.presentation.dto.auth;

import jakarta.validation.constraints.NotBlank; // Annotation kiểm tra chuỗi không được để trống (bắt buộc nhập)

/**
 * TẦNG: presentation/dto/auth (Data Transfer Object)
 * NHIỆM VỤ: Hứng dữ liệu JSON gửi lên từ Client trong request ĐĂNG NHẬP.
 * KHÔNG ĐƯỢC LÀM: Không tự so khớp mật khẩu, không gọi database.
 *
 * KHÁI NIỆM OOP:
 * - Áp dụng `record` để tạo DTO ngắn gọn, an toàn, bất biến.
 */
public record LoginRequest(

        // Ràng buộc: Bắt buộc phải có tên đăng nhập khi đăng nhập
        @NotBlank(message = "Tên đăng nhập không được để trống")
        String username,

        // Ràng buộc: Bắt buộc phải có mật khẩu khi đăng nhập
        @NotBlank(message = "Mật khẩu không được để trống")
        String password
) {
    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: AuthController (hứng dữ liệu từ body của POST /api/auth/login), AuthService (đọc username/password để đối chiếu).
     * - Gọi tới: Không gọi tới file nào khác.
     */
}
