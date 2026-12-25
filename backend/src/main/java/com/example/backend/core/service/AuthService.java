package com.example.backend.core.service;

import com.example.backend.core.entity.User;                                 // Import entity User để tạo mới và đọc dữ liệu người dùng
import com.example.backend.core.enums.Role;                                  // Import enum Role để chỉ định quyền CUSTOMER khi đăng ký
import com.example.backend.core.repository.UserRepository;                  // Import repository để gọi các câu lệnh thao tác với cơ sở dữ liệu MySQL
import com.example.backend.presentation.dto.auth.LoginRequest;               // Import DTO chứa thông tin client gửi lên để đăng nhập
import com.example.backend.presentation.dto.auth.RegisterRequest;            // Import DTO chứa thông tin client gửi lên để đăng ký
import com.example.backend.presentation.dto.user.UserResponse;               // Import DTO đóng gói dữ liệu phản hồi an toàn cho client (không chứa password)
import org.springframework.http.HttpStatus;                                  // Cung cấp các mã trạng thái HTTP chuẩn (200 OK, 201 CREATED, 400, 401, 403, 409...)
import org.springframework.security.crypto.password.PasswordEncoder;         // Công cụ mã hóa mật khẩu băm BCrypt tiêm từ PasswordConfig
import org.springframework.stereotype.Service;                               // Đánh dấu class này là Service Component chứa Business Logic của hệ thống
import org.springframework.web.server.ResponseStatusException;               // Ngoại lệ chuẩn của Spring Web giúp trả ngay mã lỗi HTTP và câu thông báo về Client

/**
 * TẦNG: core/service (Tầng nghiệp vụ - Business Logic Layer)
 * NHIỆM VỤ: Là "bộ não" của hệ thống, chứa toàn bộ thuật toán, kiểm tra điều kiện, xử lý tính toán và ra quyết định.
 * KHÔNG ĐƯỢC LÀM: Tuyệt đối KHÔNG tự viết câu lệnh SQL (phải giao việc đó cho UserRepository).
 *
 * ANNOTATION:
 * - @Service: Báo cho Spring Boot biết đây là Service Bean. Spring sẽ khởi tạo nó và quản lý vòng đời trong container.
 *
 * ĐÂY LÀ NƠI CHỨA: "LOGIC NGHIỆP VỤ"
 */
@Service
public class AuthService {

    // Khai báo các phụ thuộc (Dependencies) bắt buộc
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    /**
     * KHÁI NIỆM OOP: CONSTRUCTOR INJECTION (Tiêm phụ thuộc qua hàm dựng)
     * - Khi Spring khởi tạo AuthService, nó sẽ tìm trong bộ nhớ xem đã có Bean `UserRepository` và `PasswordEncoder` chưa.
     * - Sau đó, Spring tự động truyền các đối tượng đó vào hàm khởi tạo này.
     * - Nhờ từ khóa `final`, các biến này không bao giờ bị null và không thể bị sửa đổi trong lúc chạy.
     */
    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * CHỨC NĂNG: ĐĂNG KÝ TÀI KHOẢN MỚI
     *
     * CÁC BƯỚC XỬ LÝ (LOGIC):
     * Bước 1 [Logic + Query DB]: Kiểm tra xem username đã có ai dùng chưa. Nếu trùng -> ném lỗi 409 (Conflict).
     * Bước 2 [Logic]: Băm mật khẩu thô của người dùng sang chuỗi mã hóa BCrypt.
     * Bước 3 [Logic]: Tạo đối tượng User, luôn gán role là CUSTOMER (client không được tự phong làm ADMIN).
     * Bước 4 [Query DB]: Lưu user vào bảng users qua UserRepository.save(user).
     * Bước 5 [Logic]: Đóng gói thành UserResponse (loại bỏ password) và trả về cho Controller.
     *
     * @param request Dữ liệu người dùng gửi từ form đăng ký
     * @return UserResponse chứa thông tin tài khoản vừa tạo
     */
    public UserResponse register(RegisterRequest request) {

        // --- BƯỚC 1: KIỂM TRA TRÙNG USERNAME (Logic kiểm tra) ---
        // Gọi xuống tầng Repository để truy vấn DB kiểm tra xem username đã tồn tại chưa
        boolean exists = userRepository.existsByUsername(request.username());
        if (exists) {
            // Ném lỗi 409 Conflict: xung đột dữ liệu tài nguyên
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Tên đăng nhập '" + request.username() + "' đã được sử dụng. Vui lòng chọn tên khác!"
            );
        }

        // --- BƯỚC 2: MÃ HÓA MẬT KHẨU (Logic bảo mật) ---
        // Tuyệt đối KHÔNG BAO GIỜ lưu mật khẩu gốc vào database!
        // Dùng BCrypt để băm mật khẩu thành chuỗi 60 ký tự không thể dịch ngược
        String hashedPassword = passwordEncoder.encode(request.password());

        // --- BƯỚC 3: TẠO ĐỐI TƯỢNG USER MỚI (Logic nghiệp vụ) ---
        // Quy tắc: Luôn ép vai trò mặc định là CUSTOMER để bảo đảm an toàn hệ thống
        User newUser = new User(
                request.username(),
                hashedPassword,
                request.fullName(),
                request.phone(),
                request.idCard(),
                Role.CUSTOMER
        );

        // --- BƯỚC 4: GHI DỮ LIỆU XUỐNG CSDL (Query DB) ---
        // Gọi UserRepository để thực thi câu lệnh SQL INSERT vào bảng users
        User savedUser = userRepository.save(newUser);

        // --- BƯỚC 5: CHUYỂN ĐỔI SANG DTO TRẢ VỀ (Logic định dạng phản hồi) ---
        // Không gửi password ra ngoài, chỉ gửi các thông tin an toàn qua UserResponse
        return UserResponse.fromEntity(savedUser);
    }

    /**
     * CHỨC NĂNG: ĐĂNG NHẬP
     *
     * CÁC BƯỚC XỬ LÝ (LOGIC):
     * Bước 1 [Query DB]: Tìm user trong DB theo username. Nếu KHÔNG tìm thấy -> ném lỗi 401.
     * Bước 2 [Logic]: So khớp mật khẩu người dùng nhập với mật khẩu băm trong DB bằng BCrypt matches().
     *                 Nếu KHÔNG khớp -> ném lỗi 401.
     *                 LƯU Ý BẢO MẬT: Dùng CHUNG một câu thông báo lỗi cho cả 2 trường hợp sai username hoặc sai pass.
     * Bước 3 [Logic]: Kiểm tra trạng thái tài khoản `active`. Nếu active = false -> ném lỗi 403 (Forbidden - Tài khoản bị khóa).
     * Bước 4 [Logic]: Đăng nhập thành công -> trả về thông tin user (không kèm token, không kèm password).
     *
     * @param request Dữ liệu đăng nhập (username và password)
     * @return UserResponse chứa thông tin tài khoản đăng nhập thành công
     */
    public UserResponse login(LoginRequest request) {

        // --- BƯỚC 1: TÌM NGƯỜI DÙNG THEO USERNAME (Query DB) ---
        // Nếu không tìm thấy, lập tức ném lỗi 401 Unauthorized
        User user = userRepository.findByUsername(request.username())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Tên đăng nhập hoặc mật khẩu không chính xác!"
                ));

        // --- BƯỚC 2: SO KHỚP MẬT KHẨU (Logic bảo mật) ---
        // Vì mật khẩu trong DB đã băm BCrypt kèm Salt ngẫu nhiên, ta PHẢI dùng passwordEncoder.matches()
        // Tham số 1: mật khẩu gốc do client gửi lên (raw password)
        // Tham số 2: mật khẩu đã băm lưu trong DB (encoded password)
        boolean isPasswordMatch = passwordEncoder.matches(request.password(), user.getPassword());
        if (!isPasswordMatch) {
            // Ném lỗi 401 Unauthorized với câu thông báo GIỐNG HỆT Bước 1 (tránh kẻ xấu đoán biết tài khoản có tồn tại hay không)
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Tên đăng nhập hoặc mật khẩu không chính xác!"
            );
        }

        // --- BƯỚC 3: KIỂM TRA TRẠNG THÁI TÀI KHOẢN (Logic nghiệp vụ) ---
        // Nếu chủ nhà trọ đã khóa tài khoản này (active = false) thì không cho đăng nhập
        if (!user.isActive()) {
            // Ném lỗi 403 Forbidden: Bị từ chối truy cập do tài khoản bị vô hiệu hóa
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ ban quản lý để được hỗ trợ!"
            );
        }

        // --- BƯỚC 4: HOÀN TẤT ĐĂNG NHẬP (Logic phản hồi) ---
        // Trả về thông tin người dùng (không trả token, không trả password)
        return UserResponse.fromEntity(user);
    }

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: AuthController (nhận yêu cầu từ API và chuyển cho AuthService xử lý).
     * - Gọi tới: UserRepository (để thao tác DB), PasswordEncoder (để mã hóa/so sánh mật khẩu), User, UserResponse.
     */
}
