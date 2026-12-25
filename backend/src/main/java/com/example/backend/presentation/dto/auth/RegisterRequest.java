package com.example.backend.presentation.dto.auth;

import jakarta.validation.constraints.NotBlank; // Annotation kiểm tra chuỗi không được null, không được rỗng và không chỉ toàn khoảng trắng
import jakarta.validation.constraints.Size;     // Annotation kiểm tra độ dài chuỗi (tối thiểu / tối đa)

/**
 * TẦNG: presentation/dto/auth (Data Transfer Object - Đối tượng truyền tải dữ liệu)
 * NHIỆM VỤ: Hứng dữ liệu JSON gửi lên từ Client (Postman/Frontend) trong request ĐĂNG KÝ tài khoản.
 * KHÔNG ĐƯỢC LÀM: Không chứa code lưu database, không chứa logic kiểm tra trùng username.
 *
 * KHÁI NIỆM MỚI TRONG JAVA 14+:
 * - `record`: Là một cấu trúc đặc biệt của Java hiện đại dùng để tạo các class chỉ để chứa dữ liệu bất biến (immutable data carrier).
 * - Java tự động sinh sẵn cho bạn constructor, getter (dưới dạng tenThuocTinh()), equals(), hashCode(), và toString() mà không cần viết tay hay dùng Lombok.
 */
public record RegisterRequest(

        // Ràng buộc: Bắt buộc phải nhập tên đăng nhập
        @NotBlank(message = "Tên đăng nhập không được để trống")
        String username,

        // Ràng buộc: Mật khẩu không được để trống và tối thiểu 6 ký tự
        @NotBlank(message = "Mật khẩu không được để trống")
        @Size(min = 6, message = "Mật khẩu phải có tối thiểu 6 ký tự")
        String password,

        // Ràng buộc: Họ tên là thông tin bắt buộc đối với khách thuê
        @NotBlank(message = "Họ và tên không được để trống")
        String fullName,

        // Số điện thoại liên hệ (tùy chọn)
        String phone,

        // Căn cước công dân / CMND (tùy chọn)
        String idCard
) {
    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: AuthController (nhận request body từ client), AuthService (đọc thông tin đăng ký).
     * - Gọi tới: Không gọi tới file nào khác.
     */
}
