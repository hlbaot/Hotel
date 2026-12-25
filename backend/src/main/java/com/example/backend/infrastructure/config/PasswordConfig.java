package com.example.backend.infrastructure.config;

import org.springframework.context.annotation.Bean;                    // Đánh dấu phương thức tạo ra một Spring Bean (đối tượng do Spring quản lý toàn cục)
import org.springframework.context.annotation.Configuration;           // Đánh dấu class này là class cấu hình (Configuration Component) của ứng dụng
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder; // Thuật toán băm mật khẩu chuẩn công nghiệp BCrypt (có tự sinh muối - Salt)
import org.springframework.security.crypto.password.PasswordEncoder;     // Giao diện (Interface) trừu tượng của Spring định nghĩa các hàm encode() và matches()

/**
 * TẦNG: infrastructure/config (Tầng hạ tầng - Cấu hình hệ thống)
 * NHIỆM VỤ: Khởi tạo và cung cấp công cụ mã hóa mật khẩu (PasswordEncoder) cho toàn bộ ứng dụng sử dụng.
 * KHÔNG ĐƯỢC LÀM: Không chứa logic đăng ký hay gọi database tại đây.
 *
 * TẠI SAO CẦN CLASS NÀY?
 * - Trong dự án này, chúng ta KHÔNG dùng `spring-boot-starter-security` (để tránh bị bộ lọc chặn URL).
 * - Chúng ta chỉ dùng thư viện nhẹ `spring-security-crypto`.
 * - Do đó, Spring Boot không tự tạo sẵn bean `PasswordEncoder`. Ta cần tự viết class này với annotation `@Configuration` và `@Bean`.
 */
@Configuration
public class PasswordConfig {

    /**
     * ANNOTATION @Bean:
     * - Khi Spring Boot khởi động, nó sẽ quét thấy annotation @Bean này và gọi hàm passwordEncoder().
     * - Kết quả trả về (đối tượng BCryptPasswordEncoder) sẽ được đưa vào "Spring Application Context" (kho chứa bean).
     * - Sau đó, bất kỳ Service nào cần mã hóa mật khẩu (như AuthService) chỉ việc khai báo trong constructor là Spring tự động tiêm (inject) vào.
     *
     * THUẬT TOÁN BCRYPT:
     * - Mỗi lần băm mật khẩu, BCrypt tự động sinh ra một chuỗi ngẫu nhiên gọi là Salt (Muối).
     * - Do đó, cùng một mật khẩu "123456", nếu băm 2 lần sẽ ra 2 chuỗi hash hoàn toàn khác nhau.
     * - Để so khớp mật khẩu, ta dùng hàm `matches(rawPassword, encodedPassword)` thay vì so sánh bằng toán tử `==` hay `equals()`.
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: Spring Boot Container khi ứng dụng khởi động.
     * - Cung cấp bean cho: AuthService (để mã hóa mật khẩu đăng ký và so khớp mật khẩu đăng nhập).
     */
}
