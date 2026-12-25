package com.example.backend.presentation.dto.user;

import com.example.backend.core.entity.User; // Import entity User để lấy dữ liệu chuyển đổi sang UserResponse
import com.example.backend.core.enums.Role;   // Import enum Role để trả về vai trò của user
import java.time.LocalDateTime;               // Kiểu dữ liệu thời gian tạo tài khoản

/**
 * TẦNG: presentation/dto/user (Data Transfer Object)
 * NHIỆM VỤ: Đóng gói thông tin người dùng an toàn để trả về cho Client (Frontend/Postman).
 *
 * NGUYÊN TẮC BẢO MẬT CỐT LÕI:
 * - TUYỆT ĐỐI KHÔNG BAO GIỜ trả thuộc tính `password` ra ngoài JSON!
 * - Ở giai đoạn này: KHÔNG trả token (vì chưa dùng JWT).
 * - Sử dụng record để đảm bảo dữ liệu phản hồi không bị sửa đổi sau khi tạo.
 */
public record UserResponse(
        Long id,
        String username,
        String fullName,
        String phone,
        String idCard,
        Role role,
        boolean active,
        LocalDateTime createdAt
) {
    /**
     * PHƯƠNG THỨC TIỆN ÍCH (Static Factory Method):
     * Giúp chuyển đổi nhanh từ 1 đối tượng User (Entity trong database) sang 1 đối tượng UserResponse (JSON gửi về client).
     *
     * @param user Đối tượng thực thể User lấy từ database
     * @return UserResponse đã được lọc bỏ password
     */
    public static UserResponse fromEntity(User user) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getFullName(),
                user.getPhone(),
                user.getIdCard(),
                user.getRole(),
                user.isActive(),
                user.getCreatedAt()
        );
    }

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: AuthService (tạo kết quả trả về sau khi đăng ký hoặc đăng nhập thành công), AuthController (trả về qua ResponseEntity).
     * - Gọi tới: User.java, Role.java.
     */
}
