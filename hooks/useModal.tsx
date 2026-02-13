import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface ModalContextType {
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export const ModalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [modalCount, setModalCount] = useState(0);

  const openModal = useCallback(() => {
    setModalCount(prev => prev + 1);
  }, []);

  const closeModal = useCallback(() => {
    setModalCount(prev => Math.max(0, prev - 1));
  }, []);

  return (
    <ModalContext.Provider value={{ isModalOpen: modalCount > 0, openModal, closeModal }}>
      {children}
    </ModalContext.Provider>
  );
};

export const useModal = (): ModalContextType => {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
};

/**
 * Hook to automatically register/unregister a modal based on its open state.
 * Use this in components that have modals.
 */
export const useModalState = (isOpen: boolean) => {
  const { openModal, closeModal } = useModal();

  React.useEffect(() => {
    if (isOpen) {
      openModal();
      return () => closeModal();
    }
  }, [isOpen, openModal, closeModal]);
};
