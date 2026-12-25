package com.example.backend.presentation.controller;

import com.example.backend.core.service.AuthService;                       // Import AuthService để ủy quyền việc xử lý logic cho tầng Service
import com.example.backend.presentation.dto.auth.LoginRequest;               // Import DTO hứng dữ liệu đăng nhập từ JSON
import com.example.backend.presentation.dto.auth.RegisterRequest;            // Import DTO hứng dữ liệu đăng ký từ JSON
import com.example.backend.presentation.dto.user.UserResponse;               // Import DTO kết quả trả về cho client
import jakarta.validation.Valid;                                             // Yêu cầu Spring kiểm tra tính hợp lệ dữ liệu theo các annotation (@NotBlank, @Size) khai báo trong DTO
import org.springframework.http.HttpStatus;                                  // Cung cấp các mã HTTP Status Code chuẩn (201 CREATED, 200 OK...)
import org.springframework.http.ResponseEntity;                              // Đối tượng bọc dữ liệu và mã trạng thái HTTP gửi về cho Client
import org.springframework.web.bind.annotation.PostMapping;                  // Định tuyến các yêu cầu HTTP phương thức POST
import org.springframework.web.bind.annotation.RequestBody;                  // Chỉ định Spring đọc dữ liệu JSON trong phần Body của HTTP request và parse thành đối tượng Java
import org.springframework.web.bind.annotation.RequestMapping;               // Thiết lập tiền tố URL chung cho toàn bộ các API trong Controller này
import org.springframework.web.bind.annotation.RestController;              // Đánh dấu class này là REST API Controller (tự động chuyển kết quả trả về thành JSON)

/**
 * TẦNG: presentation/controller (Tầng giao diện - API Controller)
 * NHIỆM VỤ:
 * - Tiếp nhận HTTP Request từ bên ngoài (Frontend Web, Mobile App, Postman, Swagger).
 * - Kiểm tra định dạng dữ liệu đầu vào (nhờ @Valid).
 * - Chuyển tiếp việc xử lý cho AuthService.
 * - Đóng gói kết quả thành HTTP Response kèm mã trạng thái (Status Code: 201, 200) gửi lại cho Client.
 *
 * KHÔNG ĐƯỢC LÀM:
 * - Tuyệt đối KHÔNG chứa logic tính toán hay kiểm tra điều kiện nghiệp vụ ở đây.
 * - Tuyệt đối KHÔNG gọi trực tiếp UserRepository hay viết câu lệnh SQL ở đây.
 *
 * ANNOTATION CẤP CLASS:
 * - @RestController = @Controller + @ResponseBody: Báo cho Spring biết đây là API Controller và kết quả trả về của các hàm sẽ tự động được chuyển thành chuỗi JSON.
 * - @RequestMapping("/api/auth"): Mọi đường dẫn URL trong class này đều bắt đầu bằng "/api/auth".
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    // Khai báo phụ thuộc AuthService. 'final' để không bị thay đổi.
    private final AuthService authService;

    /**
     * KHÁI NIỆM OOP: TIÊM PHỤ THUỘC (Constructor Dependency Injection)
     * - Spring tự động tìm Bean `AuthService` và truyền vào khi tạo đối tượng AuthController.
     */
    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /**
     * API ĐĂNG KÝ TÀI KHOẢN MỚI
     * - Đường dẫn đầy đủ: POST http://localhost:8080/api/auth/register
     *
     * GIẢI THÍCH ANNOTATION TRÊN HÀM VÀ THAM SỐ:
     * - @PostMapping("/register"): Tiếp nhận HTTP request phương thức POST gửi đến đuôi URL "/register".
     * - @Valid: Kích hoạt bộ kiểm tra lỗi của Jakarta Validation trên DTO RegisterRequest.
     *           Nếu client gửi thiếu trường (@NotBlank) hoặc mật khẩu dưới 6 ký tự (@Size), Spring sẽ tự động từ chối ngay với mã lỗi 400 Bad Request trước khi kịp chạy vào trong hàm!
     * - @RequestBody: Yêu cầu Spring đọc chuỗi JSON từ Client gửi lên (request body) và tự động gán vào đối tượng RegisterRequest.
     *
     * @param request Dữ liệu đăng ký từ client
     * @return HTTP 201 CREATED kèm thông tin tài khoản vừa tạo (không có mật khẩu)
     */
    @PostMapping("/register")
    public ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request) {

        // Bước 1: Ủy quyền xử lý đăng ký toàn bộ cho AuthService
        UserResponse response = authService.register(request);

        // Bước 2: Trả về kết quả với mã HTTP 201 (CREATED - Đã tạo mới tài nguyên thành công)
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * API ĐĂNG NHẬP
     * - Đường dẫn đầy đủ: POST http://localhost:8080/api/auth/login
     *
     * GIẢI THÍCH ANNOTATION TRÊN HÀM VÀ THAM SỐ:
     * - @PostMapping("/login"): Tiếp nhận HTTP request phương thức POST gửi đến đuôi URL "/login".
     * - @Valid: Kiểm tra username và password không được để trống.
     * - @RequestBody: Hứng chuỗi JSON gửi lên từ client và chuyển thành LoginRequest.
     *
     * @param request Dữ liệu gồm username và password
     * @return HTTP 200 OK kèm thông tin người dùng đăng nhập thành công
     */
    @PostMapping("/login")
    public ResponseEntity<UserResponse> login(@Valid @RequestBody LoginRequest request) {

        // Bước 1: Gọi AuthService kiểm tra tên đăng nhập, mật khẩu và trạng thái tài khoản
        UserResponse response = authService.login(request);

        // Bước 2: Đăng nhập hợp lệ, trả về mã HTTP 200 (OK) kèm thông tin user
        return ResponseEntity.ok(response);
    }

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: Client (Frontend/Postman/Swagger) gửi HTTP Request đến cổng 8080.
     * - Gọi tới: AuthService (để thực hiện logic đăng ký và đăng nhập).
     */
}
