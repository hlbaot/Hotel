import React from "react";
import Image from "next/image";
import styles from "../../scss/views/RegisterBanner.module.scss";

export const RegisterBanner: React.FC = () => {
  return (
    <div className={styles.illustrationCol}>
      <Image
        src="/images/auth-register.jpg"
        alt="Phòng trọ ngập tràn ánh nắng tại Trọ Ơi"
        fill
        priority
        className={styles.bgImage}
      />
      <div className={styles.overlay} />

      <div className={styles.storyContent}>
        <div className={styles.storyBadge}>
          <span className={styles.storyBadgeDot} />
          <span>Bắt Đầu Hành Trình Mới</span>
        </div>

        <div className={styles.storyBody}>
          <h2 className={styles.storyTitle}>Khởi đầu mới tại chốn an cư lý tưởng</h2>
          <p className={styles.storyDesc}>
            Mỗi căn phòng tại Trọ Ơi không chỉ là nơi ngả lưng, mà là không gian để bạn nuôi dưỡng ước mơ, tái tạo năng lượng và tận hưởng trọn vẹn sự tự do.
          </p>

          <div className={styles.featureList}>
            <div className={styles.featureItem}>
              <div className={styles.featureIcon}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <strong className={styles.featureTitle}>Hình ảnh thật 100%</strong>
                <p className={styles.featureDesc}>Ảnh chụp thực tế, giá niêm yết rõ ràng không phát sinh phí ẩn</p>
              </div>
            </div>

            <div className={styles.featureItem}>
              <div className={styles.featureIcon}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <strong className={styles.featureTitle}>Hợp đồng minh bạch</strong>
                <p className={styles.featureDesc}>Ký kết rõ ràng, theo dõi hóa đơn và chỉ số điện nước trực tuyến</p>
              </div>
            </div>

            <div className={styles.featureItem}>
              <div className={styles.featureIcon}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <strong className={styles.featureTitle}>An ninh & tiện nghi</strong>
                <p className={styles.featureDesc}>Khóa vân tay an toàn, camera 24/7, giờ giấc tự do không chung chủ</p>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.socialProof}>
          <div className={styles.proofBadge}>
            <span className={styles.starIcon}>★</span>
            <span>98.6% khách thuê hài lòng và gắn bó lâu dài cùng Trọ Ơi</span>
          </div>
        </div>
      </div>
    </div>
  );
};
