"use client";

import React from "react";
import { CustomerLayout } from "../../layouts/CustomerLayout/CustomerLayout";
import { Card } from "../../components/Card/Card";
import { useAuth } from "../../hooks/useAuth";
import styles from "../../scss/views/ProfileView.module.scss";

export const ProfileView: React.FC = () => {
  const { user } = useAuth();

  return (
    <CustomerLayout>
      <div className={`container ${styles.profileContainer}`}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Hồ sơ cá nhân của bạn 🏡</h1>
          <p className={styles.pageSubtitle}>Xem thông tin tài khoản và hợp đồng thuê phòng hiện tại</p>
        </div>

        <div className={styles.gridCols}>
          {/* Thông tin cá nhân */}
          <Card padding="md" className={styles.infoCard}>
            <div className={styles.cardHeader}>
              <div className={styles.avatar}>{user?.fullName?.charAt(0) || "U"}</div>
              <div>
                <h2 className={styles.userName}>{user?.fullName || "Nguyễn Thu Hà"}</h2>
                <span className={styles.roleBadge}>Khách thuê phòng</span>
              </div>
            </div>

            <div className={styles.detailsList}>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Tên đăng nhập:</span>
                <span className={styles.detailValue}>@{user?.username || "khachhang"}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Số điện thoại:</span>
                <span className={styles.detailValue}>{user?.phone || "0987 654 321"}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Số CCCD/CMND:</span>
                <span className={styles.detailValue}>{user?.idCard || "079202005678"}</span>
              </div>
              <div className={styles.detailRow}>
                <span className={styles.detailLabel}>Trạng thái tài khoản:</span>
                <span className={styles.statusActive}>● Đang hoạt động bình thường</span>
              </div>
            </div>
          </Card>

          {/* Phòng đang thuê & Hợp đồng */}
          <Card padding="md" className={styles.contractCard}>
            <h3 className={styles.cardTitle}>Phòng Đang Thuê: P.202</h3>
            <p className={styles.roomType}>Căn hộ mini ban công hoa giấy - Tầng 2</p>

            <div className={styles.contractDetails}>
              <div className={styles.contractItem}>
                <span className={styles.contractLabel}>Tiền phòng:</span>
                <span className={styles.priceHighlight}>3.000.000 đ/tháng</span>
              </div>
              <div className={styles.contractItem}>
                <span className={styles.contractLabel}>Hiệu lực hợp đồng:</span>
                <span className={styles.contractValue}>15/01/2026 - 15/01/2027</span>
              </div>
              <div className={styles.contractItem}>
                <span className={styles.contractLabel}>Tiền cọc giữ phòng:</span>
                <span className={styles.contractValue}>3.000.000 đ (Đã đóng)</span>
              </div>
            </div>

            <div className={styles.comingSoonBox}>
              💡 Tính năng xem chi tiết chỉ số điện nước & thanh toán online sắp ra mắt!
            </div>
          </Card>
        </div>
      </div>
    </CustomerLayout>
  );
};
