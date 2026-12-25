import React from "react";
import Image from "next/image";
import styles from "../../scss/views/LoginBanner.module.scss";

export const LoginBanner: React.FC = () => {
  return (
    <div className={styles.illustrationCol}>
      <Image
        src="/images/auth-login.jpg"
        alt="Không gian phòng trọ ấm cúng tại Trọ Ơi"
        fill
        priority
        className={styles.bgImage}
      />
      <div className={styles.overlay} />

      <div className={styles.storyContent}>
        <div className={styles.storyBadge}>
          <span className={styles.storyBadgeDot} />
          <span>Chốn Về Ấm Êm</span>
        </div>

        <div className={styles.storyBody}>
          <h2 className={styles.storyTitle}>Trở về nhà, rũ bỏ âu lo</h2>
          <p className={styles.storyDesc}>
            Sau một ngày dài bận rộn giữa phố thị, điều tuyệt vời nhất là mở cửa bước vào không gian bình yên của riêng mình — nơi mọi hóa đơn điện nước đều rõ ràng và cuộc sống luôn thảnh thơi.
          </p>

          <div className={styles.statsRow}>
            <div className={styles.statItem}>
              <span className={styles.statNumber}>1.200+</span>
              <span className={styles.statLabel}>Khách thuê an tâm</span>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={styles.statNumber}>100%</span>
              <span className={styles.statLabel}>Minh bạch chi phí</span>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={styles.statNumber}>24/7</span>
              <span className={styles.statLabel}>Hỗ trợ phòng trọ</span>
            </div>
          </div>
        </div>

        <div className={styles.storyQuoteCard}>
          <p className={styles.quoteText}>
            &ldquo;Từ ngày ở đây, điện nước rõ ràng từng số, hỏng hóc nhắn là có thợ qua sửa ngay. Thực sự an tâm như ở nhà!&rdquo;
          </p>
          <div className={styles.quoteAuthor}>
            <div className={styles.quoteAvatar}>T</div>
            <div>
              <div className={styles.authorName}>Thu Trang</div>
              <div className={styles.authorRole}>Thuê phòng P.302 &bull; 2 năm gắn bó</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
