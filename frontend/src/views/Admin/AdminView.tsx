"use client";

import React from "react";
import { AdminLayout } from "../../layouts/AdminLayout/AdminLayout";
import { Card } from "../../components/Card/Card";
import styles from "../../scss/views/AdminView.module.scss";

export const AdminView: React.FC = () => {
  const stats = [
    { title: "Tổng số phòng", value: "6 phòng", note: "Toàn bộ khu trọ", icon: "🚪", color: "teal" },
    { title: "Phòng đang thuê", value: "1 phòng", note: "Tỷ lệ lấp đầy: 17%", icon: "🔑", color: "orange" },
    { title: "Phòng còn trống", value: "4 phòng", note: "Sẵn sàng đón khách mới", icon: "✨", color: "green" },
    { title: "Doanh thu dự kiến", value: "3.200.000 đ", note: "Kỳ tháng 10/2026", icon: "💰", color: "blue" },
  ];

  return (
    <AdminLayout>
      <div className={styles.dashboardContainer}>
        <div className={styles.welcomeBanner}>
          <h1 className={styles.title}>Tổng quan tình hình khu trọ 🌿</h1>
          <p className={styles.subtitle}>
            Chào mừng bạn đến với trang quản trị. Dưới đây là các chỉ số nhanh trong tháng.
          </p>
        </div>

        {/* 4 thẻ thống kê số liệu */}
        <div className={styles.statsGrid}>
          {stats.map((s) => (
            <Card key={s.title} padding="md" className={styles.statCard}>
              <div className={styles.statHeader}>
                <span className={styles.statTitle}>{s.title}</span>
                <span className={styles.statIcon}>{s.icon}</span>
              </div>
              <div className={styles.statValue}>{s.value}</div>
              <div className={styles.statNote}>{s.note}</div>
            </Card>
          ))}
        </div>

        {/* Bảng tác vụ nhanh hoặc danh sách hoạt động gần đây */}
        <Card padding="md" className={styles.recentSection}>
          <h2 className={styles.sectionHeading}>📋 Hoạt động gần đây</h2>
          <div className={styles.activityList}>
            <div className={styles.activityItem}>
              <span className={styles.activityDot} />
              <div className={styles.activityText}>
                <strong>Nguyễn Thu Hà</strong> vừa gửi yêu cầu thuê phòng <strong>P.101</strong>
              </div>
              <span className={styles.activityTime}>10 phút trước</span>
            </div>
            <div className={styles.activityItem}>
              <span className={styles.activityDot} />
              <div className={styles.activityText}>
                Đã ghi nhận số điện nước kỳ tháng 10 cho phòng <strong>P.202</strong>
              </div>
              <span className={styles.activityTime}>Hôm qua</span>
            </div>
            <div className={styles.activityItem}>
              <span className={styles.activityDot} />
              <div className={styles.activityText}>
                Phòng <strong>P.302</strong> được chuyển sang trạng thái bảo trì sơn tường
              </div>
              <span className={styles.activityTime}>2 ngày trước</span>
            </div>
          </div>
        </Card>
      </div>
    </AdminLayout>
  );
};
