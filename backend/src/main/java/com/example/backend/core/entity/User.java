package com.example.backend.core.entity;

import com.example.backend.core.enums.Role; // Sử dụng kiểu enum Role vừa tạo để phân quyền cho người dùng
import java.time.LocalDateTime;             // Kiểu dữ liệu chuẩn của Java 8+ dùng để lưu ngày giờ (created_at)

/**
 * TẦNG: core/entity (Thực thể miền - Domain Entity)
 * NHIỆM VỤ: Đại diện cho cấu trúc 1 dòng dữ liệu trong bảng 'users' của MySQL dưới dạng đối tượng Java.
 * KHÔNG ĐƯỢC LÀM: Không chứa code kết nối database, không tự viết câu lệnh SQL, không xử lý logic đăng ký/đăng nhập.
 *
 * KHÁI NIỆM OOP ĐƯỢC ÁP DỤNG:
 * 1. Tính đóng gói (Encapsulation): 
 *    - Toàn bộ thuộc tính đều để `private`. Các class bên ngoài KHÔNG thể trực tiếp gán đè dữ liệu.
 *    - Phải truy xuất thông qua các hàm `public getter / setter`.
 * 2. Hàm khởi tạo (Constructor):
 *    - Khởi tạo không tham số (No-argument Constructor): Giúp tạo đối tượng rỗng rồi dùng setter gán từng cột sau khi truy vấn DB.
 *    - Khởi tạo có tham số (Parameterized Constructor): Tiện lợi khi tạo một người dùng mới từ code logic nghiệp vụ.
 */
public class User {

    // Khóa chính (Primary Key), tương ứng cột 'id BIGINT' tự tăng trong MySQL
    private Long id;

    // Tên đăng nhập duy nhất, tương ứng cột 'username VARCHAR(50)'
    private String username;

    // Chuỗi mật khẩu đã được băm (hash BCrypt), tương ứng cột 'password VARCHAR(255)'
    private String password;

    // Họ và tên người dùng, tương ứng cột 'full_name VARCHAR(100)'
    private String fullName;

    // Số điện thoại liên hệ, tương ứng cột 'phone VARCHAR(20)'
    private String phone;

    // Căn cước công dân / CMND, tương ứng cột 'id_card VARCHAR(20)'
    private String idCard;

    // Vai trò người dùng (ADMIN hoặc CUSTOMER), tương ứng cột 'role VARCHAR(20)'
    private Role role;

    // Trạng thái tài khoản (true: hoạt động, false: bị khóa), tương ứng cột 'active BOOLEAN'
    private boolean active;

    // Thời gian tạo tài khoản, tương ứng cột 'created_at DATETIME'
    private LocalDateTime createdAt;

    /**
     * Constructor mặc định (không tham số).
     * Mặc định khi vừa tạo mới, gán role = CUSTOMER và active = true (chưa bị khóa).
     */
    public User() {
        this.role = Role.CUSTOMER;
        this.active = true;
    }

    /**
     * Constructor đầy đủ tham số để tạo nhanh một User mới trong code logic.
     */
    public User(String username, String password, String fullName, String phone, String idCard, Role role) {
        this.username = username;
        this.password = password;
        this.fullName = fullName;
        this.phone = phone;
        this.idCard = idCard;
        this.role = role != null ? role : Role.CUSTOMER;
        this.active = true;
    }

    // ==================== CÁC PHƯƠNG THỨC GETTER / SETTER ====================

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getIdCard() {
        return idCard;
    }

    public void setIdCard(String idCard) {
        this.idCard = idCard;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    /*
     * Mối quan hệ liên kết:
     * - Được gọi bởi: UserRepository (để chứa dữ liệu trả về từ MySQL), AuthService (để đóng gói dữ liệu user).
     * - Gọi tới: Role.java.
     */
}