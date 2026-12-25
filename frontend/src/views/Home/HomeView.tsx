"use client";

import React, { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { GuestLayout } from "../../layouts/GuestLayout/GuestLayout";
import { Card } from "../../components/Card/Card";
import { Button } from "../../components/Button/Button";
import { mockGetRooms } from "../../data/mockData";
import { Room } from "../../types";
import { ReviewSection } from "./ReviewSection";
import styles from "../../scss/views/HomeView.module.scss";

interface HeroSlide {
  id: number;
  image: string;
  badge: string;
  title: string;
  subtitle: string;
  tag: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 1,
    image: "/images/hero-banner.jpg",
    badge: "✨ CHỐN VỀ ẤM ÊM",
    title: "Tìm Căn Phòng Ấm Áp Cho Chặng Đường Mới",
    subtitle:
      "Hệ thống phòng trọ sạch đẹp, an ninh vân tay 24/7, giờ giấc tự do không chung chủ, quản lý chỉ số điện nước minh bạch ngay trên điện thoại của bạn.",
    tag: "Studio Panorama • Ban công nhiều cây xanh & đón nắng",
  },
  {
    id: 2,
    image: "/images/room-1.jpg",
    badge: "🌙 TRỞ VỀ NHÀ, RŨ BỎ ÂU LO",
    title: "Không Gian Bình Yên Sau Ngày Dài Bận Rộn",
    subtitle:
      "Mỗi căn phòng đều được chăm chút kỹ lưỡng từ ánh đèn vàng dịu mắt, giường nệm êm ái đến dịch vụ hỗ trợ kỹ thuật tận tâm 24/7.",
    tag: "Phòng ngủ ấm áp • Cách âm yên tĩnh & view thành phố",
  },
  {
    id: 3,
    image: "/images/room-2.jpg",
    badge: "🌱 BẮT ĐẦU HÀNH TRÌNH MỚI",
    title: "Chốn An Cư Lý Tưởng Cho Cuộc Sống Tự Do",
    subtitle:
      "Ảnh thật 100%, hợp đồng minh bạch, giá thuê niêm yết rõ ràng không phát sinh phụ phí ẩn. Giữ chỗ chỉ trong 30 giây.",
    tag: "Studio Japandi • Sẵn bàn làm việc & máy giặt riêng",
  },
];

export const HomeView: React.FC = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    mockGetRooms().then((data) => {
      setRooms(data);
      setLoading(false);
    });
  }, []);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const prevSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  // Tự động chuyển slide mỗi 5.5 giây (nếu người dùng không hover chuột)
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      nextSlide();
    }, 5500);
    return () => clearInterval(timer);
  }, [nextSlide, isPaused]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("vi-VN").format(price) + " đ/tháng";
  };

  const activeSlideData = HERO_SLIDES[currentSlide];

  return (
    <GuestLayout>
      {/* ========================================================= */}
      {/* HERO SECTION DẠNG SLIDER NỀN TOÀN CẢNH FULL SCREEN       */}
      {/* ========================================================= */}
      <section
        className={styles.heroSection}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Các lớp ảnh nền Slider chuyển động */}
        <div className={styles.slidesContainer}>
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={slide.id}
              className={`${styles.slideItem} ${idx === currentSlide ? styles.slideActive : ""}`}
            >
              <Image
                src={slide.image}
                alt={slide.title}
                fill
                priority={idx === 0}
                className={styles.slideImage}
              />
            </div>
          ))}
        </div>

        {/* Lớp phủ gradient tạo độ sâu và tương phản */}
        <div className={styles.heroOverlay} />

        {/* Nút điều khiển lùi Slide */}
        <button
          type="button"
          onClick={prevSlide}
          className={`${styles.sliderNavBtn} ${styles.prevBtn}`}
          aria-label="Ảnh trước"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        {/* Nút điều khiển tiến Slide */}
        <button
          type="button"
          onClick={nextSlide}
          className={`${styles.sliderNavBtn} ${styles.nextBtn}`}
          aria-label="Ảnh tiếp theo"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>

        {/* Nội dung chính giữa Hero */}
        <div className={`container ${styles.heroInner}`}>
          <div className={styles.heroBadge}>
            <span className={styles.badgeDot} />
            <span>{activeSlideData.badge}</span>
          </div>

          <h1 className={styles.heroTitle}>{activeSlideData.title}</h1>

          <p className={styles.heroSubtitle}>{activeSlideData.subtitle}</p>

          <div className={styles.heroActions}>
            <a href="#rooms">
              <Button variant="primary" size="lg">
                Xem phòng trống ngay &darr;
              </Button>
            </a>
            <Link href="/register" className={styles.btnRegisterHero}>
              Đăng ký tài khoản
            </Link>
          </div>

          {/* Tag vị trí / điểm nổi bật của slide hiện tại */}
          <div className={styles.slideCaptionPill}>
            <span>📍</span>
            <span>{activeSlideData.tag}</span>
          </div>

          {/* Chấm phân trang Slider */}
          <div className={styles.sliderDots}>
            {HERO_SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentSlide(idx)}
                className={`${styles.sliderDot} ${idx === currentSlide ? styles.sliderDotActive : ""}`}
                aria-label={`Chuyển tới ảnh ${idx + 1}`}
              />
            ))}
          </div>

          {/* Thanh chỉ số uy tín Glassmorphism */}
          <div className={styles.statsBar}>
            <div className={styles.statItem}>
              <span className={styles.statNumber}>6+</span>
              <span className={styles.statLabel}>Phòng Studio tiện nghi</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNumber}>100%</span>
              <span className={styles.statLabel}>Ảnh chụp thực tế</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNumber}>1.200+</span>
              <span className={styles.statLabel}>Khách thuê gắn bó</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNumber}>4.9 ★</span>
              <span className={styles.statLabel}>Đánh giá hài lòng</span>
            </div>
          </div>
        </div>
      </section>

      {/* Điểm Nổi Bật (Features Section) */}
      <section className={styles.featuresSection}>
        <div className="container">
          <div className={styles.featuresGrid}>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>🔑</div>
              <h3 className={styles.featureTitle}>Nhận Phòng Nhanh</h3>
              <p className={styles.featureDesc}>
                Xem phòng thực tế, giữ chỗ và ký hợp đồng trực tuyến tiện lợi chỉ trong 30 giây.
              </p>
            </div>

            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>📱</div>
              <h3 className={styles.featureTitle}>Quản Lý Minh Bạch</h3>
              <p className={styles.featureDesc}>
                Ghi nhận số điện nước và hóa đơn hàng tháng rõ ràng, thông báo minh bạch trên hệ thống.
              </p>
            </div>

            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>🛡️</div>
              <h3 className={styles.featureTitle}>An Ninh Tuyệt Đối</h3>
              <p className={styles.featureDesc}>
                Khóa cổng vân tay hiện đại, camera an ninh 24/7, giờ giấc tự do không chung chủ trọ.
              </p>
            </div>

            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>🛠️</div>
              <h3 className={styles.featureTitle}>Hỗ Trợ Tức Thì</h3>
              <p className={styles.featureDesc}>
                Gửi yêu cầu sửa chữa hoặc sự cố kỹ thuật qua tài khoản, thợ có mặt giải quyết trong ngày.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Danh sách phòng trống */}
      <section id="rooms" className={`container ${styles.roomSection}`}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionBadge}>
            <span>🏡 Không Gian Đang Mở</span>
          </div>
          <h2 className={styles.sectionTitle}>Danh Sách Phòng Hiện Có</h2>
          <p className={styles.sectionDesc}>
            Mỗi căn phòng đều có ảnh chụp thực tế và thông tin chi tiết minh bạch
          </p>
        </div>

        {loading ? (
          <div className={styles.loadingPlaceholder}>Đang tải danh sách phòng...</div>
        ) : (
          <div className={styles.roomGrid}>
            {rooms.map((room) => (
              <Card key={room.id} hoverable className={styles.roomCard} padding="none">
                {/* Ảnh phòng thực tế */}
                <div className={styles.roomImageWrapper}>
                  <Image
                    src={room.imageUrl || "/images/room-1.jpg"}
                    alt={`Phòng ${room.roomNumber}`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className={styles.roomImage}
                  />

                  {/* Diện tích overlay */}
                  <span className={styles.areaBadgeOverlay}>
                    📐 {room.area} m²
                  </span>

                  {/* Trạng thái phòng */}
                  <span
                    className={`${styles.statusBadge} ${
                      room.status === "AVAILABLE"
                        ? styles.statusAvailable
                        : room.status === "OCCUPIED"
                        ? styles.statusOccupied
                        : styles.statusMaintenance
                    }`}
                  >
                    {room.status === "AVAILABLE" && "● Còn trống"}
                    {room.status === "OCCUPIED" && "● Đang có người ở"}
                    {room.status === "MAINTENANCE" && "● Đang bảo trì"}
                  </span>
                </div>

                <div className={styles.roomBody}>
                  <div className={styles.roomHeaderRow}>
                    <h3 className={styles.roomNumber}>{room.roomNumber}</h3>
                    <div className={styles.roomPrice}>{formatPrice(room.price)}</div>
                  </div>

                  <p className={styles.roomDesc}>{room.description}</p>

                  <div className={styles.roomFooter}>
                    <Link href="/login" className={styles.actionBtnLink}>
                      <Button
                        variant={room.status === "AVAILABLE" ? "primary" : "outline"}
                        size="sm"
                        fullWidth
                        disabled={room.status !== "AVAILABLE"}
                      >
                        {room.status === "AVAILABLE" ? "Gửi yêu cầu thuê phòng" : "Tạm hết phòng"}
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Mục Đánh Giá & Góp Ý (Feedback Form) */}
      <ReviewSection />
    </GuestLayout>
  );
};
