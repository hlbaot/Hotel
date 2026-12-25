package com.example.backend.core.repository;

import com.example.backend.core.entity.User;                            // Import entity User để chứa kết quả đọc từ MySQL hoặc chuẩn bị ghi vào DB
import com.example.backend.core.enums.Role;                             // Import enum Role để chuyển chuỗi string trong DB sang kiểu enum
import org.springframework.jdbc.core.JdbcTemplate;                      // Công cụ lõi của Spring Framework để thực thi các câu lệnh SQL tới MySQL
import org.springframework.jdbc.core.RowMapper;                         // Giao diện (interface) định nghĩa cách biến từng dòng kết quả trong ResultSet thành đối tượng Java
import org.springframework.jdbc.support.GeneratedKeyHolder;             // Công cụ giúp hứng lại ID tự tăng (AUTO_INCREMENT) mà MySQL vừa sinh ra
import org.springframework.jdbc.support.KeyHolder;                      // Interface tổng quát lưu trữ khóa chính vừa được sinh
import org.springframework.stereotype.Repository;                       // Đánh dấu class này là một Repository Bean để Spring quản lý (Data Access Layer)

import java.sql.PreparedStatement;                                      // Đối tượng JDBC chuẩn dùng để biên dịch trước câu SQL với tham số ? (tránh SQL Injection)
import java.sql.Statement;                                              // Cung cấp cờ Statement.RETURN_GENERATED_KEYS yêu cầu MySQL trả lại ID tự sinh
import java.sql.Timestamp;                                              // Kiểu dữ liệu thời gian của JDBC tương thích với cột DATETIME của MySQL
import java.util.Optional;                                              // Hộp chứa an toàn (có thể có giá trị hoặc rỗng), tránh lỗi NullPointerException

/**
 * TẦNG: core/repository (Tầng truy cập dữ liệu - Data Access Layer)
 * NHIỆM VỤ: DUY NHẤT tương tác với cơ sở dữ liệu MySQL (viết câu lệnh SQL, thực thi SELECT, INSERT).
 * KHÔNG ĐƯỢC LÀM: Tuyệt đối KHÔNG chứa logic nghiệp vụ (ví dụ: không kiểm tra mật khẩu đúng/sai, không băm mật khẩu ở đây).
 *
 * ANNOTATION:
 * - @Repository: Báo cho Spring Boot biết đây là thành phần kết nối dữ liệu. Spring sẽ quản lý nó như một Spring Bean và tự động bắt các lỗi SQL của database để ném ra ngoại lệ phù hợp.
 *
 * NƠI NÀY LÀ: "QUERY DB" (Toàn bộ các truy vấn vào CSDL phải tập trung tại đây).
 */
@Repository
public class UserRepository {

    // Khai báo công cụ JdbcTemplate. 'final' để đảm bảo biến này không bị gán lại sau khi khởi tạo.
    private final JdbcTemplate jdbcTemplate;

    /**
     * KHÁI NIỆM OOP: TIÊM PHỤ THUỘC QUA CONSTRUCTOR (Constructor Dependency Injection)
     * - Thay vì tự dùng `new JdbcTemplate(...)`, chúng ta yêu cầu Spring tự động truyền (tiêm) đối tượng JdbcTemplate đã được cấu hình sẵn từ application.properties vào đây.
     * - Đây là cách làm chuẩn nhất hiện nay (không dùng @Autowired trên field).
     */
    public UserRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * ROW MAPPER: Bộ chuyển đổi dữ liệu.
     * Nhiệm vụ: Đọc từng cột từ ResultSet (con trỏ đọc dữ liệu MySQL) và set vào từng thuộc tính tương ứng của User.
     * Tham số: 
     * - rs: ResultSet trỏ vào dòng hiện tại của MySQL.
     * - rowNum: Số thứ tự dòng (0, 1, 2...).
     */
    private final RowMapper<User> userRowMapper = (rs, rowNum) -> {
        User user = new User();
        user.setId(rs.getLong("id"));
        user.setUsername(rs.getString("username"));
        user.setPassword(rs.getString("password"));
        user.setFullName(rs.getString("full_name"));
        user.setPhone(rs.getString("phone"));
        user.setIdCard(rs.getString("id_card"));
        user.setRole(Role.valueOf(rs.getString("role"))); // Chuyển chuỗi "CUSTOMER" / "ADMIN" trong DB thành Role enum
        user.setActive(rs.getBoolean("active"));

        Timestamp createdAtTimestamp = rs.getTimestamp("created_at");
        if (createdAtTimestamp != null) {
            user.setCreatedAt(createdAtTimestamp.toLocalDateTime());
        }
        return user;
    };

    /**
     * [QUERY DB] Tìm kiếm người dùng dựa vào tên đăng nhập (username).
     * Phục vụ cho chức năng Đăng Nhập.
     *
     * @param username Tên đăng nhập người dùng nhập vào
     * @return Optional<User>: chứa User nếu tìm thấy, hoặc rỗng nếu không tồn tại
     */
    public Optional<User> findByUsername(String username) {
        // Luôn dùng dấu hỏi chấm (?) làm placeholder, KHÔNG BAO GIỜ cộng chuỗi (chống tấn công SQL Injection)
        String sql = "SELECT id, username, password, full_name, phone, id_card, role, active, created_at " +
                     "FROM users WHERE username = ?";

        // jdbcTemplate.query thực thi SQL và dùng userRowMapper để chuyển thành danh sách các User
        return jdbcTemplate.query(sql, userRowMapper, username)
                .stream()
                .findFirst(); // Lấy bản ghi đầu tiên nếu có, trả về Optional
    }

    /**
     * [QUERY DB] Kiểm tra xem username đã tồn tại trong database hay chưa.
     * Phục vụ cho chức năng Đăng Ký (tránh đăng ký trùng username).
     *
     * @param username Tên đăng nhập cần kiểm tra
     * @return true nếu đã có người dùng tên này, ngược lại false
     */
    public boolean existsByUsername(String username) {
        String sql = "SELECT COUNT(*) FROM users WHERE username = ?";
        
        // queryForObject: dùng khi câu truy vấn chỉ trả về đúng 1 con số (hoặc 1 giá trị đơn lẻ)
        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, username);
        
        return count != null && count > 0;
    }

    /**
     * [QUERY DB] Thêm mới một bản ghi User vào bảng 'users'.
     * Phục vụ cho chức năng Đăng Ký.
     *
     * @param user Đối tượng user chứa các thông tin cần lưu (mật khẩu đã được mã hóa ở tầng Service)
     * @return User vừa được lưu kèm ID tự sinh từ MySQL
     */
    public User save(User user) {
        String sql = "INSERT INTO users (username, password, full_name, phone, id_card, role, active) " +
                     "VALUES (?, ?, ?, ?, ?, ?, ?)";

        // KeyHolder dùng để nhận lại ID tự tăng mà MySQL vừa cấp phát sau khi INSERT thành công
        KeyHolder keyHolder = new GeneratedKeyHolder();

        // jdbcTemplate.update thực thi câu lệnh INSERT/UPDATE/DELETE
        jdbcTemplate.update(connection -> {
            // RETURN_GENERATED_KEYS báo cho MySQL: "hãy trả lại ID tự tăng cho tôi"
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, user.getUsername());
            ps.setString(2, user.getPassword());
            ps.setString(3, user.getFullName());
            ps.setString(4, user.getPhone());
            ps.setString(5, user.getIdCard());
            ps.setString(6, user.getRole().name()); // Lưu tên enum dạng chuỗi ("CUSTOMER")
            ps.setBoolean(7, user.isActive());
            return ps;
        }, keyHolder);

        // Lấy ID tự sinh từ MySQL gán ngược lại vào đối tượng User trong bộ nhớ
        if (keyHolder.getKey() != null) {
            user.setId(keyHolder.getKey().longValue());
        }

        return user;
    }

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: AuthService (để lấy dữ liệu kiểm tra đăng nhập hoặc lưu user đăng ký mới).
     * - Gọi tới: MySQL Database (qua JdbcTemplate), User entity, Role enum.
     */
}